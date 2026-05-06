import { redirect } from "next/navigation";

/**
 * /scheme-assistant now redirects to /schemes where the full
 * memory-aware Scheme Advisor & AI chat experience lives.
 */
export default function SchemeAssistantRedirect() {
    redirect("/schemes");
}
