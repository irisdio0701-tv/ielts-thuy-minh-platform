import { PageHero } from "@/components/PageHero";
import { BookCards } from "@/components/BookCards";
export default function BooksPage() { return <><PageHero kicker="Books" title="Published IELTS books." description="Browse IELTS THÙY MINH writing tips, speaking frameworks, reading strategies, and listening traps." aside={<p>Draft books are hidden from students.</p>} /><BookCards /></>; }
