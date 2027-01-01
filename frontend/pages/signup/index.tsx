import { useRouter } from "next/router";
import { useEffect } from "react";

// Existing signup links lead to the same Google / guest entry point.
export default function Signup() {
  const router = useRouter();
  useEffect(() => {
    if (!router.isReady) return;
    const redirect = router.query.redirect === "/checkout" ? "/checkout" : "";
    void router.replace(redirect ? { pathname: "/login", query: { redirect } } : "/login");
  }, [router, router.isReady, router.query.redirect]);
  return null;
}
