import { Inbox } from 'lucide-react';

export default function EmptyState({
  title = 'Nothing here yet',
  message,
  action,
  icon: Icon = Inbox,
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <Icon className="text-slate-300" size={40} />
      <p className="font-medium text-slate-700">{title}</p>
      {message && <p className="max-w-sm text-sm text-slate-500">{message}</p>}
      {action}
    </div>
  );
}
