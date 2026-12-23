"use client";

import { Button, Skeleton } from "@watchborne/electrons";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { LogoutButton } from "@/app/auth/components/LogoutButton";
import { Navbar as LayoutNavbar, NavbarLink } from "@/app/components/layout/Navbar";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

export function Navbar() {
  const t = useTranslations("");

  const [user, setUser] = useState<{ id: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    const checkUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
      setIsLoading(false);
    };

    checkUser();

    // The marketing pages stay mounted across a sign-out (the homepage redirects to itself),
    // so the navbar must follow the session instead of reading it only once.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const links = [
    { key: "features", label: t("layout.navbar.navigation.features"), url: "/features" },
    { key: "pricing", label: t("layout.navbar.navigation.pricing"), url: "/pricing" },
    { key: "contact", label: t("layout.navbar.navigation.contact"), url: "/contact" },
  ] satisfies NavbarLink[];

  return (
    <LayoutNavbar links={links}>
      {isLoading ? (
        <Skeleton className="h-8 w-[290px]" />
      ) : user ? (
        <>
          <Button variant="info" size="sm" asChild>
            <Link href="/app/dashboard">{t("layout.navbar.actions.dashboard")}</Link>
          </Button>

          <LogoutButton />
        </>
      ) : (
        <>
          <Button variant="ghost" asChild>
            <Link href="/login">{t("layout.navbar.actions.login")}</Link>
          </Button>

          <Button variant="charge" asChild>
            <Link href="/signup">{t("layout.navbar.actions.requestAlphaAccess")}</Link>
          </Button>
        </>
      )}
    </LayoutNavbar>
  );
}
