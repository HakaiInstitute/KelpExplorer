export const CONTACT_EMAIL = "data@hakai.org";
export const CONTACT_SUBJECT = "KelpExplorer feedback";

export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  CONTACT_SUBJECT,
)}`;

/** Anchor for the contact section on the About page. */
export const CONTACT_HASH = "contact";
export const CONTACT_PATH = `/about#${CONTACT_HASH}`;

/** Google Form backing the contact form ("KelpExplorer Feedback"). */
export const CONTACT_FORM_ACTION =
  "https://docs.google.com/forms/d/e/1FAIpQLSd-RrXFJfx9NUUlzD_VrowlWdmdJUEuLGeUiP9pv0TUzHaHyg/formResponse";

// Field names the Google Form expects. The email address is collected by the
// form itself rather than as a question, so it posts under `emailAddress`
// instead of an `entry.<id>` key. All four fields are required by the form.
export const CONTACT_FORM_FIELDS = {
  email: "emailAddress",
  name: "entry.1414160400",
  subject: "entry.1334461092",
  message: "entry.1437277226",
};
