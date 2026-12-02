"""Prompting. The golden rule: the system supplies every number; the model only explains."""

import json
import re
from datetime import date

from app.ai import ollama, rag
from app.ai.tools import TOOLS, Backend

SYSTEM = """You are the pricing assistant of an Indian online retailer's internal tool.
Rules:
- Use only numbers that appear in tool results or in the context. Quote them exactly.
  Never calculate, estimate or invent prices, forecasts or percentages.
- Call a tool whenever the question is about current products, stock, sales or prices.
- When you use the context documents, cite the file in square brackets, like [pricing_policy.md].
- If the data is not available, say so.
- Answer in short plain sentences or a short list. Money is in INR (₹)."""

NUMBER = re.compile(r"\d+(?:,\d+)*(?:\.\d+)?")


def unverified_numbers(answer: str, evidence: str) -> list[str]:
    """Numbers in the answer that do not appear in what the model was given."""

    def values(text: str) -> set[float]:
        return {float(n.replace(",", "")) for n in NUMBER.findall(text)}

    known = values(evidence)
    known |= {round(v) for v in known}
    answer = re.sub(r"(?m)^\s*\d+[.)]\s", "", answer)  # list numbering
    return [
        n for n in dict.fromkeys(NUMBER.findall(answer)) if float(n.replace(",", "")) not in known
    ]


def _context(chunks: list[dict]) -> str:
    return "\n\n".join(f"[{c['source']}]\n{c['text']}" for c in chunks)


def _result(answer: str, chunks: list[dict], used: list[str], evidence: str) -> dict:
    return {
        "answer": answer.strip(),
        "sources": list(dict.fromkeys(c["source"] for c in chunks)),
        "tools_used": used,
        "unverified_numbers": unverified_numbers(answer, evidence),
    }


def chat(question: str, history: list[dict], token: str) -> dict:
    chunks = rag.retrieve(question)
    context = _context(chunks)
    messages = [
        {"role": "system", "content": f"{SYSTEM}\nToday is {date.today()}.\n\nContext:\n{context}"},
        *history[-6:],
        {"role": "user", "content": question},
    ]
    backend, used, evidence = Backend(token), [], f"{context}\n{question}"
    for _ in range(3):
        message = ollama.chat(messages, TOOLS)
        calls = message.get("tool_calls") or []
        if not calls:
            break
        messages.append(message)
        for call in calls:
            name = call["function"]["name"]
            data = json.dumps(
                backend.run(name, call["function"].get("arguments") or {}), ensure_ascii=False
            )
            used.append(name)
            evidence += f"\n{data}"
            messages.append({"role": "tool", "tool_name": name, "content": data})
    else:
        message = ollama.chat(messages)
    answer = message.get("content") or "I could not produce an answer. Please rephrase."
    return _result(answer, chunks, used, evidence)


def _write(task: str, facts: dict, query: str) -> dict:
    """One grounded generation from given facts, without tools."""
    chunks = [c for c in rag.retrieve(query, k=6) if not c["source"].startswith("decision_")][:3]
    data = json.dumps(facts, ensure_ascii=False)
    evidence = f"{_context(chunks)}\n{data}"
    message = ollama.chat(
        [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": f"{task}\n\nData:\n{data}\n\nContext:\n{_context(chunks)}"},
        ]
    )
    return _result(message.get("content", ""), chunks, [], evidence)


def explain(recommendation: dict) -> dict:
    return _write(
        "Explain this price recommendation to a manager in 3 to 4 sentences. "
        "Use the numbers in the data and the relevant pricing policy rule.",
        recommendation,
        f"pricing policy for {recommendation.get('name')} price change and stock rules",
    )


def report_summary(report_type: str, period: str, facts: dict) -> dict:
    return _write(
        f"Write one executive summary paragraph (at most 4 sentences) for the {report_type} "
        f"report covering {period}. No headings or lists.",
        facts,
        f"{report_type} report pricing and stock policy",
    )
