import gibdd_familiarize from "./document-templates/gibdd_familiarize.html?raw";
import court_familiarize from "./document-templates/court_familiarize.html?raw";
import victim_requalify_gibdd from "./document-templates/victim_requalify_gibdd.html?raw";
import receipt from "./document-templates/receipt.html?raw";
import requalify_gibdd from "./document-templates/requalify_gibdd.html?raw";
import trace_expertise from "./document-templates/trace_expertise.html?raw";
import requalify_court from "./document-templates/requalify_court.html?raw";
import attach_court from "./document-templates/attach_court.html?raw";
import postpone_court from "./document-templates/postpone_court.html?raw";
import art29_court from "./document-templates/art29_court.html?raw";
import terminate_court from "./document-templates/terminate_court.html?raw";

export const TEMPLATES: Record<string, string> = {
  gibdd_familiarize, court_familiarize, victim_requalify_gibdd, receipt, requalify_gibdd,
  trace_expertise, requalify_court, attach_court, postpone_court, art29_court, terminate_court,
};