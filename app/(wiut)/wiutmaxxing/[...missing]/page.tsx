import { notFound } from "next/navigation";

/** Anything else under /wiutmaxxing gets this section's own 404, not the main site's. */
export default function Missing() {
  notFound();
}
