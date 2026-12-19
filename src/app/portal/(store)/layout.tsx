import { PortalFrame } from "../portal-header";

export default function StoreLayout({children}:{children:React.ReactNode}) {
  return <PortalFrame>{children}</PortalFrame>;
}
