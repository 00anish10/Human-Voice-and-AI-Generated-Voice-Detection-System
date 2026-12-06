import { Link } from 'react-router-dom';
import { Home, SearchX } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

export default function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon={<SearchX className="size-6" />}
        title="Page not found"
        description="The page you're looking for doesn't exist or may have moved."
        action={
          <Link to="/">
            <Button leftIcon={<Home className="size-4" />}>
              Back to dashboard
            </Button>
          </Link>
        }
      />
    </Card>
  );
}
