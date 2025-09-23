import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function OpsPage() {
  return (
    <div className="min-h-screen bg-tvs-dark text-tvs-main flex items-center justify-center">
      <div className="text-center space-y-6">
        <h1 className="text-4xl font-bold">Admin Demo</h1>
        <p className="text-tvs-muted text-lg">
          Operations dashboard coming soon...
        </p>
        <Button asChild>
          <Link href="/">← Back to Home</Link>
        </Button>
      </div>
    </div>
  );
}
