import { pageMetadata } from "../../../lib/seo";
import { AssetImage } from "../../../components/asset";
import { PageTitle } from "../../../components/public-ui";
import { getProfile, getSettings } from "../../../lib/public-api";
import { ContactForm } from "../../../components/public-controls";

export const metadata = pageMetadata("Contact", "/contact");
export default async function Contact() {
  const [settings, profile] = await Promise.all([getSettings(), getProfile()]);
  const links = [
    ...(profile?.public_email ? [[profile.public_email, `mailto:${profile.public_email}`]] : []),
    ...(profile?.public_phone ? [[profile.public_phone, `tel:${profile.public_phone.replace(/[^\d+]/g, "")}`]] : []),
    ...Object.entries(profile?.contact_links ?? {}),
  ];
  return <div className="wrap contact"><div><PageTitle label="Contact" title="Let’s talk." >Tell me what you are building or what you would like to assess.</PageTitle><p className="privacy">I use your contact details to review and respond to your enquiry.</p>{links.length > 0 && <ul>{links.map(([label, href]) => <li key={label}><a className="text-link" href={href}>{label}</a></li>)}</ul>}{profile?.cv && <a className="text-link" href={profile.cv.url} download>Download CV (PDF)</a>}{profile?.contact_photo && <AssetImage asset={profile.contact_photo} className="contact-portrait" />}</div>{settings?.contact_enabled === false ? <p>Enquiries are currently closed.</p> : <ContactForm />}</div>;
}
