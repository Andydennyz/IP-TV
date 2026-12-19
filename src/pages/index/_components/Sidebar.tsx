import { useState, useEffect } from "react";
import {
  Tv,
  Trophy,
  Newspaper,
  Star,
  Film,
  Music2,
  LayoutGrid,
  Heart,
  CalendarDays,
  Clock,
  Settings,
  LogOut,
  Search,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { useAuth } from "@/hooks/use-auth.ts";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import type { ViewState } from "../_lib/types.ts";

type Category = Doc<"categories">;

const ICON_MAP: Record<string, LucideIcon> = {
  Tv,
  Trophy,
  Newspaper,
  Star,
  Film,
  Music2,
};

type Props = {
  categories: Category[];
  view: ViewState;
  onSelectView: (view: ViewState) => void;
  isLoading: boolean;
  favoritesCount: number;
  historyCount: number;
  onOpenSearch: () => void;
};

export default function Sidebar({ categories, view, onSelectView, isLoading, favoritesCount, historyCount, onOpenSearch }: Props) {
  return (
    <aside className="hidden md:flex w-[210px] shrink-0 h-full bg-sidebar border-r border-sidebar-border flex-col overflow-hidden">
      {/* Brand header */}
      <div className="px-4 py-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center shrink-0">
            <Tv className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <p className="text-sm font-bold text-sidebar-foreground leading-tight tracking-wide">
              StreamTV
            </p>
            <p className="text-[9px] text-muted-foreground leading-tight uppercase tracking-widest">
              IPTV Platform
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <button
          onClick={onOpenSearch}
          className="w-full mb-2 flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-muted-foreground bg-sidebar-accent/60 border border-sidebar-border hover:text-sidebar-foreground hover:border-primary/40 transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Search</span>
          <kbd className="text-[10px] font-mono px-1.5 rounded border border-sidebar-border bg-background/60">/</kbd>
        </button>
        <NavButton
          icon={LayoutGrid}
          label="All Channels"
          active={view === "all"}
          onClick={() => onSelectView("all")}
        />
        <NavButton
          icon={Heart}
          label="Favorites"
          active={view === "favorites"}
          onClick={() => onSelectView("favorites")}
          badge={favoritesCount > 0 ? favoritesCount : undefined}
        />
        <NavButton
          icon={Clock}
          label="History"
          active={view === "history"}
          onClick={() => onSelectView("history")}
          badge={historyCount > 0 ? historyCount : undefined}
        />
        <NavButton
          icon={CalendarDays}
          label="Guide"
          active={view === "epg"}
          onClick={() => onSelectView("epg")}
        />

        <div className="pt-3 pb-1 px-2">
          <p className="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest">
            Categories
          </p>
        </div>

        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-3 py-2">
                <Skeleton className="w-4 h-4 rounded shrink-0" />
                <Skeleton className="h-3 flex-1" />
              </div>
            ))
          : categories.map((cat) => {
              const Icon = ICON_MAP[cat.icon] ?? Tv;
              return (
                <NavButton
                  key={cat._id}
                  icon={Icon}
                  label={cat.name}
                  active={view === cat._id}
                  onClick={() => onSelectView(cat._id)}
                />
              );
            })}
      </nav>

      {/* Live clock footer */}
      <div className="px-4 py-3 border-t border-sidebar-border space-y-2">
        <LiveClock />
        <Link to="/admin" className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent transition-all">
          <Settings className="w-3.5 h-3.5 shrink-0" />
          <span>Channel Manager</span>
        </Link>
        <AuthLoading>
          <Skeleton className="h-8 w-full rounded-md" />
        </AuthLoading>
        <Unauthenticated>
          <SignInButton className="w-full text-xs h-8" />
        </Unauthenticated>
        <Authenticated>
          <UserRow />
        </Authenticated>
      </div>
    </aside>
  );
}

function NavButton({
  icon: Icon,
  label,
  active,
  onClick,
  badge,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-all duration-150 text-left",
        active
          ? "bg-primary/15 text-primary font-semibold"
          : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
      )}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {/* Favorites count badge */}
      {badge !== undefined && !active && (
        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary/20 text-primary text-[9px] font-bold flex items-center justify-center tabular-nums shrink-0">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {active && (
        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
      )}
    </button>
  );
}

function UserRow() {
  const { user, signout } = useAuth();
  const profile = user?.profile;
  const name = profile?.name ?? profile?.email ?? "Account";
  const avatar: string | undefined =
    typeof profile?.avatar === "string" ? profile.avatar : undefined;

  return (
    <div className="flex items-center gap-2 px-2 py-1.5">
      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 overflow-hidden">
        {avatar ? (
          <img src={avatar} alt={name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-[10px] font-bold text-primary">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <span className="flex-1 text-xs text-sidebar-foreground truncate">{name}</span>
      <button
        onClick={() => void signout()}
        className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        title="Sign out"
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="text-center">
      <p className="text-sm font-semibold text-foreground tabular-nums tracking-wider">
        {now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })}
      </p>
      <p className="text-[10px] text-muted-foreground mt-0.5">
        {now.toLocaleDateString([], {
          weekday: "short",
          month: "short",
          day: "numeric",
        })}
      </p>
    </div>
  );
}
