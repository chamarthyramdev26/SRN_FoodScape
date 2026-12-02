import { Link } from 'react-router-dom';
import { Home, UtensilsCrossed } from 'lucide-react';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full text-center space-y-5">
        <p className="font-display text-7xl font-black text-[#D71920]">404</p>
        <h1 className="font-display text-3xl font-extrabold text-[#171717]">
          Page Not Found
        </h1>
        <p className="text-sm text-[#5C554E]">
          The page you are looking for doesn’t exist or may have moved. Head back to our
          storefront or browse the menu.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/home">
            <Button>
              <Home className="h-4 w-4" aria-hidden="true" />
              Go Home
            </Button>
          </Link>
          <Link to="/menu">
            <Button variant="outline">
              <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              Browse Menu
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
