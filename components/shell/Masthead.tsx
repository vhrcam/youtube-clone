import Link from "next/link";
import Logo from "@/components/Logo";

export default function Masthead() {
  return (
    <header className="fixed inset-x-0 top-0 z-[2000] flex h-14 items-center bg-bg px-4">
      <Link href="/" aria-label="YouTube Home" className="ml-4 flex h-14 items-center px-4">
        <Logo />
      </Link>
    </header>
  );
}
