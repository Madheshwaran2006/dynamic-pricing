import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';

export default function Products() {
  return (
    <>
      <PageHeader title="Products & Inventory" />
      <Card>
        <EmptyState title="Coming soon" message="This module has not been built yet." />
      </Card>
    </>
  );
}
