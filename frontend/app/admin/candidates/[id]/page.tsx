import { redirect } from "next/navigation";

// Legacy profile links return to the board so the correct application can be selected.
export default function LegacyCandidateProfilePage() { redirect("/admin/interviews"); }
