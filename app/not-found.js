import NextLink from "next/link";
import { Card, buttonVariants } from "@heroui/react";
import NavbarTop from "./components/common/NavbarTop";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground pb-10">
      <NavbarTop />
      <main className="mx-auto max-w-xl px-3 sm:px-5 py-12">
        <Card className="items-start gap-3">
          <Card.Header>
            <Card.Title className="text-base font-semibold">
              Page not found
            </Card.Title>
            <Card.Description>
              The requested NHL game or page could not be found.
            </Card.Description>
          </Card.Header>
          <Card.Footer>
            <NextLink
              href="/"
              className={buttonVariants({ size: "sm", variant: "primary" })}
            >
              Back to scoreboard
            </NextLink>
          </Card.Footer>
        </Card>
      </main>
    </div>
  );
}
