import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-24 text-center">
      <p className="font-medium">Sidan finns inte</p>
      <Link href="/" className="mt-3 inline-block text-[14px] text-muted underline underline-offset-2">
        Till startsidan
      </Link>
    </div>
  );
}
