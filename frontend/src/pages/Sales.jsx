import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';

export default function Sales() {
  return (
    <>
      <PageHeader title="Sales Data" />
      <Card>
        <EmptyState title="Coming soon" message="This module has not been built yet." />
      </Card>
    </>
  );
}
