import AuthForm from "@/components/auth-form";
import { echoaPreviewLoginOnly } from "@/lib/echoa-upstream.server";

export const metadata = {
  title: "Entrar — Echoa",
  description: "Entre na Echoa para continuar sua jornada no inglês.",
};

export default function SignInPage() {
  return <AuthForm previewLoginOnly={echoaPreviewLoginOnly()} />;
}
