import AccountScreen from "./account-screen";

// Only the public shell renders on the server. Identity is restored in the browser.
export const dynamic = "force-dynamic";

export default function Page() {
  return <AccountScreen />;
}
