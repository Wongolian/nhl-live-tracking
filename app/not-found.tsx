import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-lg px-3 py-14 sm:px-5">
      <Card>
        <CardHeader className="gap-1.5">
          <CardTitle className="text-base">Page not found</CardTitle>
          <CardDescription>
            The NHL game or page you requested could not be found.
          </CardDescription>
        </CardHeader>
        <CardFooter className="pt-2">
          <Button asChild size="sm">
            <Link href="/">
              <ArrowLeft className="size-3.5" />
              Back to scoreboard
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
