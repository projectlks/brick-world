import type { ReactNode } from 'react';
import './style.css';
export const metadata = {title:'Brick World | Creative sandbox',description:'Build anything, one brick at a time.'};
export default function Layout({children}:{children:ReactNode}) {return <html lang="en"><body>{children}</body></html>}
