// Ravenmoor's official directory (docs/08-content-guide.md §2). Genuine scenarios must use exactly these domains.
export const rulebookEntries = [
  { organisation: 'Ravenmoor', domain: 'ravenmoor.com', notes: 'Staff and services use @ravenmoor.com' },
  { organisation: 'Ravenmoor Accounts', domain: 'accounts.ravenmoor.com', notes: 'A subdomain of the company' },
  { organisation: 'Ravenmoor IT Service Desk', domain: 'it.ravenmoor.com', notes: 'Never asks for passwords or codes' },
  { organisation: 'PayFlow (payments)', domain: 'payflow.com', notes: 'Sign-in only at https://payflow.com/login' },
  { organisation: 'CloudBox (file sharing)', domain: 'cloudbox.com', notes: 'Shares come from share@cloudbox.com' },
] as const;
