import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';

export default function Reports() {
  return (
    <>
      <PageHeader title="Reports" />
      <Card>
        <EmptyState title="Coming soon" message="This module has not been built yet." />
      </Card>
    </>
  );
}
