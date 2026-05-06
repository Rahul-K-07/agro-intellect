import type { Metadata } from "next";
import SchemesClient from "./SchemesClient";

export const metadata: Metadata = {
    title: "Scheme Advisor & AI Chat",
    description:
        "Discover 948+ government agriculture schemes. AI-powered search, profile-based filtering, and a memory-aware AI assistant for eligibility, documents, and application steps.",
};

export default function SchemesPage() {
    return <SchemesClient />;
}
