import { ReactNode, useEffect } from "react";
import { BrandWordmark } from "@/components/member/BrandWordmark";
import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { MemberThemeProvider, useMemberTheme } from "./MemberTheme";
import { ReadingReminder } from "./ReadingReminder";
import { cn } from "@/lib/utils";
import { BRAND_NAME } from "@/lib/brand";

interface AppLayoutProps {
  children: ReactNode;
}

function MemberShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useMemberTheme();

  useEffect(() => {
    const previous = document.title;
    document.title = `${BRAND_NAME} | Jordana Cantarelli`;
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className={cn("member-shell min-h-screen", theme === "dark" && "member-dark")}>
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 pt-4">
        <Link to="/membros/app" className="text-xl text-foreground" aria-label={`${BRAND_NAME}, início`}>
          <BrandWordmark />
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-soft"
          aria-pressed={theme === "dark"}
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          {theme === "dark" ? "Claro" : "Escuro"}
        </button>
      </div>
      <ReadingReminder />
      <main className="pb-24">
        <div className="container mx-auto max-w-lg px-4 py-4">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <MemberThemeProvider>
      <MemberShell>{children}</MemberShell>
    </MemberThemeProvider>
  );
}
