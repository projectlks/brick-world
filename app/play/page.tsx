'use client';
import dynamic from 'next/dynamic';
const Workshop = dynamic(()=>import('../../src/Workshop.jsx'),{ssr:false,loading:()=> <main className="loading">Opening the workshop...</main>});
export default function Play(){return <Workshop/>}
