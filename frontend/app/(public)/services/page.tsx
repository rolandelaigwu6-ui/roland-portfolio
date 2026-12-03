import { pageMetadata } from "../../../lib/seo";
import { ContactLink, PageTitle } from "../../../components/public-ui";
import { getCollection } from "../../../lib/public-api";

export const metadata = pageMetadata("Services", "/services");
export default async function Services() {
  const services = await getCollection("services");
  return <div className="wrap services"><PageTitle label="Services" title="Build, modernize and assess." /><div className="service-list">{services.map(service => <details key={service.title}><summary>{service.title}</summary><div>{service.description && <p>{service.description}</p>}<h2>Scope</h2><p>{service.scope}</p><h2>Deliverables</h2><p>{service.deliverables}</p><ContactLink>{service.cta || "Ask about this service"}</ContactLink></div></details>)}</div></div>;
}
