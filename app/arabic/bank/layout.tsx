import { Suspense, type ReactNode } from "react";
import BankBar from "@/components/arabic-course/BankBar";

/** The bank keeps one top bar across Vocabulary and Grammar, so its switch can slide. */
export default function BankLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}><BankBar /></Suspense>
      {children}
    </>
  );
}
