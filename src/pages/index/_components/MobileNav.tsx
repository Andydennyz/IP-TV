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
  ChevronDown,
  ChevronUp,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { useAuth } from "@/hooks/use-auth.ts";
import { Link } from "react-router-dom";
import { Settings, LogOut, Search } from "lucide-react";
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

export default function MobileNav({
  categories,
  view,
  onSelectView,
  isLoading,
  favoritesCount,
  historyCount,
  onOpenSearch,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const primaryTabs = [
    { id: "all" as ViewState, icon: LayoutGrid, label: "Channels" },
    { id: "favorites" as ViewState, icon: Heart, label: "Favorites", badge: favoritesCount },
    { id: "history" as ViewState, icon: Clock, label: "History", badge: historyCount },
    { id: "epg" as ViewState, icon: CalendarDays, label: "Guide" },
  ];

  const handleSelect = (id: ViewState) => {
    onSelectView(id);
    setDrawerOpen(false);
  };

  return (
    <>
      {/* Drawer backdrop */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Categories drawer – slides up from bottom */}
      {drawerOpen && (
        <div className="md:hidden fixed bottom-14 left-0 right-0 z-50 bg-sidebar border-t border-sidebar-border rounded-t-2xl shadow-2xl max-h-[60vh] overflow-y-auto">
          <div className="px-4 py-3 border-b border-sidebar-border flex items-center justify-between">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Categories</p>
            <button onClick={() => setDrawerOpen(false)} className="text-muted-foreground cursor-pointer">
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
          <div className="p-2 grid grid-cols-2 gap-1">
            {isLoading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 rounded-md" />
                ))
              : categories.map((cat) => {
                  const Icon = ICON_MAP[cat.icon] ?? Tv;
                  return (
                    <button
                      key={cat._id}
                      onClick={() => handleSelect(cat._id)}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2.5 rounded-md text-sm transition-all text-left cursor-pointer",
                        view === cat._id
                          ? "bg-primary/15 text-primary font-semibold"
                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{cat.name}</span>
                    </button>
                  );
                })}
          </div>
          {/* Account + Admin row */}
          <div className="px-4 py-3 border-t border-sidebar-border flex items-center gap-2">
            <Link
              to="/admin"
              className="flex items-center gap-1.5 text-xs text-muted-foreground px-2 py-1.5 rounded-md hover:bg-sidebar-accent"
              onClick={() => setDrawerOpen(false)}
            >
              <Settings className="w-3.5 h-3.5" />
              Channel Manager
            </Link>
            <div className="ml-auto">
              <AuthLoading><Skeleton className="h-7 w-20 rounded-md" /></AuthLoading>
              <Unauthenticated><SignInButton className="h-7 text-xs" /></Unauthenticated>
              <Authenticated><MobileUserRow /></Authenticated>
            </div>
          </div>
        </div>
      )}

      {/* Fixed bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center bg-sidebar border-t border-sidebar-border h-14 safe-area-pb">
        {primaryTabs.map(({ id, icon: Icon, label, badge }) => (
          <button
            key={id}
            onClick={() => handleSelect(id)}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-all cursor-pointer relative",
              view === id ? "text-primary" : "text-muted-foreground"
            )}
          >
            <div className="relative">
              <Icon className="w-5 h-5" />
              {badge !== undefined && badge > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-primary text-primary-foreground text-[8px] font-bold flex items-center justify-center tabular-nums">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </div>
            <span className="text-[9px] font-medium leading-none">{label}</span>
            {view === id && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-primary rounded-b" />
            )}
          </button>
        ))}

        {/* Global search */}
        <button
          onClick={() => {
            setDrawerOpen(false);
            onOpenSearch();
          }}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-all cursor-pointer text-muted-foreground"
        >
          <Search className="w-5 h-5" />
          <span className="text-[9px] font-medium leading-none">Search</span>
        </button>

        {/* More / Categories button */}
        <button
          onClick={() => setDrawerOpen((v) => !v)}
          className={cn(
            "flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-all cursor-pointer relative",
            drawerOpen ? "text-primary" : "text-muted-foreground"
          )}
        >
          {drawerOpen ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
          <span className="text-[9px] font-medium leading-none">More</span>
        </button>
      </nav>
    </>
  );
}

function MobileUserRow() {
  const { user, signout } = useAuth();
  const profile = user?.profile;
  const name = profile?.name ?? profile?.email ?? "Account";
  const avatar: string | undefined =
    typeof profile?.avatar === "string" ? profile.avatar : undefined;

  return (
    <div className="flex items-center gap-2">
      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden shrink-0">
        {avatar ? (
          <img src={avatar} alt={name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-[10px] font-bold text-primary">{name.charAt(0).toUpperCase()}</span>
        )}
      </div>
      <span className="text-xs text-sidebar-foreground truncate max-w-[80px]">{name}</span>
      <button
        onClick={() => void signout()}
        className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer ml-1"
        title="Sign out"
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
