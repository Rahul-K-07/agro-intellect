import type { Metadata } from "next";
import SchemesClient from "./SchemesClient";

export const metadata: Metadata = {
    title: "Government Schemes",
    description:
        "Discover government agriculture schemes, subsidies, and financial support programs for farmers. AI-powered scheme search and personalized recommendations.",
};

export default function SchemesPage() {
    return <SchemesClient />;
}
