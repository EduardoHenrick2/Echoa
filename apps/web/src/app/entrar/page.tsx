import type { Metadata } from "next";
import AuthForm from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Entrar",
  description:
    "Entre ou crie sua conta na Echoa. Conheça quem somos, como funciona nossa jornada adaptativa de inglês e comece a praticar.",
};

export default function SignInPage() {
  return <AuthForm />;
}
