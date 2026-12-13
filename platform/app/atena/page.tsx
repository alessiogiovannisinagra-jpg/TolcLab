"use client";

import { useRouter } from "next/navigation";
import TutorWorkspace from "../components/tutor-workspace";

export default function AtenaPage() {
  const router = useRouter();
  return <TutorWorkspace fullPage onClose={() => router.push("/")} />;
}
