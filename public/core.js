'use strict';
// Inti aplikasi: helper, API, tema, router, modal, toast.
const SC = { meta: null, me: null, routes: {}, actions: {}, onChange: {}, onInput: {}, loc: null };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- format ----------
const dateFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateLong = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtDate = (d) => dateFmt.format(new Date(d + 'T00:00:00Z'));
const fmtDateLong = (d) => dateLong.format(new Date(d + 'T00:00:00Z'));
const hh = (h) => String(h).padStart(2, '0') + ':00';
const rp = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const initials = (n) => String(n).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const sportOf = (key) => SC.meta.sports.find((s) => s.key === key);
Object.assign(SC, { esc, $, $$, fmtDate, fmtDateLong, hh, rp, addDays, sportOf });

// ---------- ikon (lima ikon olahraga = logo isi/solid yang diberikan pemilik; ikon lain SVG garis satu bobot) ----------
const ICONS = {
  badminton: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2.24 20.72C0.85 20.35 -0.03 18.91 0.33 17.58C0.52 16.84 0.67 16.77 1.28 17.15C2.78 18.08 3.60 18.55 3.53 18.44C3.49 18.38 2.21 17.47 1.65 17.12C0.91 16.64 0.81 16.50 1.01 16.18C1.11 15.99 1.30 15.92 1.48 16C1.80 16.15 5.37 18.56 5.45 18.68C5.54 18.81 5.54 18.83 5.44 19C5.38 19.10 5.25 19.23 5.13 19.28C4.96 19.37 4.93 19.41 4.96 19.51C5.01 19.70 4.85 19.95 4.53 20.21C3.87 20.73 3.01 20.93 2.24 20.72ZM5.07 17.20C4.33 17.04 3.66 16.68 3.18 16.16C2.91 15.88 2.59 15.35 2.63 15.24C2.65 15.18 3.06 15.46 3.51 15.84C3.89 16.15 4.54 16.48 5.04 16.62C5.27 16.68 5.52 16.75 5.59 16.78C5.71 16.83 6.03 16.87 7.04 17C7.21 17.02 7.36 17.06 7.37 17.09C7.40 17.26 5.70 17.34 5.07 17.20ZM6.24 15.57C6.22 15.44 6.13 15.37 5.44 14.98C5.20 14.84 4.91 14.62 4.79 14.49C4.49 14.18 4.39 14.19 4.09 14.54C3.79 14.89 3.75 14.84 3.91 14.31C4.09 13.76 4.08 13.67 3.83 13.15C3.59 12.69 3.49 12.60 3.33 12.70C3.14 12.82 3.12 12.59 3.25 11.86C3.29 11.62 3.54 10.23 3.80 8.78C4.06 7.33 4.31 5.92 4.36 5.64C4.50 4.82 4.53 4.75 5.13 4.27C5.95 3.61 6 3.67 5.62 4.94C5.49 5.39 5.03 6.94 4.60 8.40C4.18 9.85 3.78 11.20 3.72 11.39C3.53 12.02 3.62 12.40 4.05 12.80C4.35 13.06 4.42 13.01 4.71 12.35C6.72 7.71 8.14 5.01 9.12 3.93C9.50 3.53 9.64 3.47 10.32 3.47C11.32 3.47 11.36 3.31 9.76 5.78C5.48 12.41 4.87 13.37 4.87 13.53C4.87 13.77 5.20 14.04 5.49 14.04C5.64 14.04 5.71 14.06 5.73 14.13C5.75 14.19 5.78 14.27 5.80 14.31C5.90 14.50 6.79 14.89 6.98 14.83C7.04 14.81 7.36 14.55 7.70 14.25C8.30 13.71 9.17 12.94 10.84 11.48C14.48 8.29 17.80 5.79 19.59 4.87C20.54 4.38 20.54 4.38 21.23 4.75C21.84 5.07 21.94 5.17 21.85 5.33C21.78 5.44 21.79 5.43 15.82 9.39C10.57 12.87 7.91 14.67 7.78 14.81C7.60 15.02 7.78 15.15 8.37 15.22C8.72 15.27 9.04 15.14 9.50 14.79C10.15 14.28 12.32 12.85 14.06 11.79C18.15 9.29 21.26 7.82 22.68 7.72C23.02 7.70 23.09 7.72 23.36 7.85C23.72 8.04 23.81 8.16 23.69 8.28C23.65 8.33 23.06 8.61 22.37 8.92C21.69 9.23 20.52 9.77 19.76 10.11C19 10.46 17.89 10.98 17.28 11.26C15.61 12.03 13.07 13.25 11.17 14.20C9.65 14.96 9.46 15.07 9.39 15.23C9.27 15.51 8.67 15.67 7.87 15.64C7.14 15.60 6.57 15.61 6.40 15.66C6.28 15.69 6.26 15.68 6.24 15.57ZM5.98 13.64C6.13 13.35 6.76 12.58 10.49 8.10C11.11 7.35 12.27 5.96 13.06 5C13.86 4.04 14.56 3.24 14.61 3.22C14.75 3.18 14.85 3.23 15.39 3.64C15.86 4 15.91 4.06 15.86 4.26C15.84 4.33 14.91 5.27 13.75 6.39C7.62 12.30 7.32 12.59 6.62 13.22C6.02 13.77 5.86 13.87 5.98 13.64Z"/>',
  futsal: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M11.63 22.58C6.93 22.04 3.30 18.19 3.13 13.58C3.09 12.42 3.15 12.34 3.32 13.31C3.83 16.06 5.17 18.29 7.30 19.89C10.14 22.03 13.75 22.50 17.24 21.20C17.58 21.07 17.86 20.98 17.88 20.99C17.98 21.09 16.44 21.89 15.66 22.15C14.40 22.56 12.87 22.72 11.63 22.58ZM14.48 20.65C14.41 20.61 14.39 20.62 15.18 20.35C16.29 19.97 17.67 19.21 18.51 18.49C22.36 15.23 23.27 9.90 20.75 5.43C20.62 5.19 20.52 4.98 20.53 4.95C20.55 4.87 21.07 5.47 21.40 5.97C23.85 9.68 23.40 14.53 20.31 17.84C19.08 19.15 17.15 20.22 15.41 20.55C14.78 20.67 14.56 20.70 14.48 20.65ZM13.79 19.39C13.79 19.28 13.94 19.21 14.78 18.91C15.85 18.52 16.13 18.47 15.77 18.72C15.23 19.11 13.79 19.60 13.79 19.39ZM3.20 18.82C2.43 17.99 1.67 16.49 1.32 15.13C0.32 11.22 1.94 7.04 5.32 4.81C6.55 4 8.46 3.31 9.36 3.36L9.63 3.37L9.17 3.53C6.15 4.55 4.07 6.34 2.80 9.02C2.12 10.44 1.86 11.65 1.86 13.38C1.86 15.25 2.22 16.65 3.14 18.37C3.33 18.72 3.48 19.03 3.47 19.05C3.47 19.08 3.34 18.97 3.20 18.82ZM7.86 18.53C6.98 17.98 6.13 17.14 5.54 16.23C5.15 15.62 5.18 15.57 5.92 15.57C6.51 15.57 6.50 15.56 7.38 16.43C8.39 17.42 8.41 17.46 8.44 17.95C8.49 18.74 8.37 18.85 7.86 18.53ZM13.55 18.11C13.18 17.62 12.35 16.42 12.32 16.33C12.28 16.23 12.67 14.53 12.82 14.15C12.89 13.99 13.13 13.83 14.18 13.31C14.86 12.97 15.08 12.88 15.17 12.90C15.28 12.93 16.54 13.80 17.06 14.21C17.19 14.31 17.30 14.44 17.32 14.50C17.35 14.64 16.55 17.19 16.43 17.30C16.32 17.42 14.01 18.26 13.81 18.26C13.70 18.26 13.64 18.22 13.55 18.11ZM17.48 17.22C17.48 17.16 17.56 16.85 17.66 16.54C17.76 16.23 17.93 15.67 18.05 15.30C18.21 14.80 18.30 14.58 18.41 14.46C18.61 14.22 19.36 13.61 19.43 13.61C19.71 13.61 19.06 15.37 18.44 16.29C18.16 16.70 17.62 17.34 17.54 17.34C17.50 17.34 17.48 17.29 17.48 17.22ZM8.13 15.92C7.67 15.47 7.30 15.05 7.28 14.99C7.26 14.91 7.36 14.55 7.56 13.89C7.90 12.79 7.95 12.67 8.10 12.59C8.25 12.51 9.92 12.09 10.10 12.09C10.25 12.09 10.34 12.17 11.08 12.91C11.87 13.70 11.91 13.74 11.91 13.91C11.91 14.24 11.46 15.87 11.34 15.99C11.24 16.09 9.25 16.74 9.04 16.74C8.97 16.74 8.68 16.48 8.13 15.92ZM16.70 12.87C15.94 12.32 15.65 12.08 15.61 11.98C15.55 11.82 15.22 9.87 15.22 9.63C15.22 9.52 15.27 9.41 15.40 9.25C15.67 8.91 16.59 8.05 16.71 8.02C16.85 7.98 18.54 8.25 18.71 8.33C19.08 8.50 19.65 10.31 19.72 11.50L19.74 12.02L19.61 12.18C19.54 12.27 19.15 12.62 18.74 12.97C18.15 13.49 17.98 13.61 17.87 13.61C17.76 13.61 17.49 13.43 16.70 12.87ZM7.59 11.64C7.31 11.49 5.83 10.41 5.78 10.34C5.76 10.29 5.74 10.21 5.74 10.15C5.74 9.99 6.60 7.67 6.69 7.58C6.74 7.53 7.21 7.36 7.74 7.19C8.27 7.02 8.88 6.83 9.08 6.76C9.44 6.65 9.47 6.65 9.57 6.72C9.72 6.81 11.06 8.67 11.10 8.83C11.14 8.98 10.18 10.93 9.98 11.09C9.87 11.18 8.83 11.48 7.86 11.70C7.79 11.72 7.68 11.69 7.59 11.64ZM20.79 11.34C20.79 11.33 20.74 11.03 20.67 10.68C20.25 8.37 19.38 6.67 17.80 5.09C15.98 3.26 13.83 2.28 11.25 2.11C9.74 2 8.35 2.22 6.78 2.80C6.43 2.92 6.13 3.02 6.12 3.01C6.08 2.96 6.56 2.65 7.08 2.38C8.30 1.76 9.92 1.37 11.31 1.37C16.44 1.37 20.70 5.43 20.87 10.46C20.89 11.07 20.88 11.30 20.84 11.33C20.81 11.35 20.79 11.35 20.79 11.34ZM4.54 10.11C4.54 9.75 5.14 8.32 5.38 8.10C5.48 8.02 5.48 8.02 5.44 8.18C5.38 8.46 4.82 9.99 4.74 10.11C4.61 10.28 4.54 10.28 4.54 10.11ZM13.07 8.60C12.51 8.50 12.01 8.40 11.96 8.36C11.78 8.24 10.39 6.28 10.39 6.15C10.39 6.08 10.45 5.95 10.51 5.87C10.97 5.32 11.75 4.44 11.83 4.38C12.38 4.03 15.48 4.77 15.68 5.31C15.74 5.44 16 7.04 16 7.22C16 7.38 15.88 7.53 15.19 8.19L14.58 8.78L14.34 8.77C14.20 8.77 13.63 8.69 13.07 8.60ZM6.69 6.53C6.60 6.44 7.07 5.99 7.71 5.56C8.60 4.96 10.39 4.30 10.39 4.56C10.39 4.70 9.59 5.61 9.38 5.72C9.27 5.77 7.06 6.48 6.81 6.54C6.76 6.55 6.70 6.55 6.69 6.53Z"/>',
  padel: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M11.12 23.38C10.99 23.27 10.97 23.20 10.98 22.91C10.99 22.72 11.01 21.70 11.03 20.65C11.10 17.55 11.03 17.38 8.15 13.94C6.19 11.59 5.77 10.90 5.37 9.32C4.44 5.63 5.84 2.36 8.89 1.09C10.01 0.62 10.51 0.53 11.97 0.53C13.44 0.53 13.78 0.59 14.80 0.97C17.19 1.87 18.63 3.78 18.88 6.40C19.01 7.68 18.73 9.36 18.19 10.61C17.81 11.49 17.35 12.14 15.87 13.91C13.72 16.48 13.34 17.06 13.06 18.19C12.93 18.71 12.92 20.27 13.02 22.91C13.04 23.43 12.93 23.50 12 23.50C11.38 23.50 11.25 23.48 11.12 23.38ZM12.45 16.81C12.76 16.50 13.30 15.72 13.39 15.45C13.49 15.14 13.38 14.88 13.08 14.74C12.74 14.58 11.26 14.58 10.92 14.74C10.43 14.97 10.45 15.35 11 16.13C11.48 16.81 11.73 17.04 12 17.04C12.17 17.04 12.28 16.98 12.45 16.81ZM10.52 11.58C10.73 11.37 10.72 11.13 10.49 10.90C10.27 10.68 10.17 10.67 9.90 10.80C9.45 11.04 9.64 11.74 10.16 11.74C10.28 11.74 10.42 11.68 10.52 11.58ZM12.34 11.61C12.79 11.19 12.22 10.46 11.72 10.81C11.30 11.11 11.49 11.73 12 11.74C12.12 11.74 12.26 11.68 12.34 11.61ZM14.22 11.57C14.45 11.28 14.38 10.96 14.06 10.78C13.84 10.67 13.72 10.69 13.51 10.90C13.17 11.24 13.36 11.74 13.84 11.74C14.03 11.74 14.12 11.70 14.22 11.57ZM8.54 9.84C9.11 9.54 8.71 8.68 8.12 8.93C7.75 9.08 7.68 9.46 7.96 9.74C8.17 9.96 8.28 9.97 8.54 9.84ZM10.49 9.74C10.83 9.40 10.64 8.90 10.16 8.90C9.61 8.90 9.45 9.58 9.93 9.85C10.14 9.97 10.29 9.94 10.49 9.74ZM12.33 9.79C12.48 9.67 12.54 9.38 12.45 9.18C12.28 8.78 11.67 8.80 11.53 9.20C11.36 9.69 11.94 10.12 12.33 9.79ZM14.06 9.86C14.55 9.59 14.40 8.90 13.84 8.90C13.36 8.90 13.17 9.40 13.51 9.74C13.72 9.95 13.84 9.97 14.06 9.86ZM16.04 9.74C16.26 9.53 16.27 9.42 16.14 9.16C15.89 8.69 15.21 8.85 15.20 9.39C15.20 9.87 15.70 10.09 16.04 9.74ZM8.65 7.91C8.99 7.62 8.76 7.03 8.31 7.03C8.11 7.03 7.77 7.35 7.77 7.54C7.77 7.73 8.11 8.06 8.31 8.06C8.40 8.06 8.55 7.99 8.65 7.91ZM10.38 8.02C10.50 7.97 10.68 7.67 10.68 7.51C10.68 7.34 10.32 7.03 10.13 7.03C10.03 7.03 9.89 7.10 9.80 7.18C9.40 7.59 9.84 8.23 10.38 8.02ZM12.30 7.97C12.59 7.76 12.57 7.33 12.28 7.13C11.88 6.85 11.35 7.26 11.52 7.71C11.61 7.94 11.76 8.05 12 8.05C12.11 8.05 12.24 8.02 12.30 7.97ZM14.20 7.90C14.58 7.52 14.16 6.88 13.66 7.09C13.15 7.30 13.29 8.06 13.84 8.06C13.97 8.06 14.10 8 14.20 7.90ZM15.93 7.99C16.45 7.75 16.15 6.93 15.59 7.06C15.19 7.14 15.05 7.68 15.37 7.93C15.56 8.08 15.70 8.09 15.93 7.99ZM8.78 5.89C8.95 5.46 8.54 5.07 8.10 5.25C7.70 5.42 7.69 5.93 8.09 6.13C8.37 6.28 8.66 6.17 8.78 5.89ZM10.49 6.06C10.60 5.95 10.68 5.80 10.68 5.70C10.68 5.51 10.36 5.15 10.19 5.15C9.63 5.15 9.44 5.89 9.93 6.17C10.14 6.29 10.29 6.26 10.49 6.06ZM12.45 5.91C12.57 5.63 12.46 5.36 12.21 5.25C11.78 5.07 11.38 5.45 11.53 5.88C11.67 6.29 12.28 6.31 12.45 5.91ZM14.06 6.17C14.56 5.91 14.38 5.15 13.81 5.15C13.64 5.15 13.32 5.51 13.32 5.70C13.32 5.89 13.64 6.25 13.81 6.25C13.87 6.25 13.98 6.22 14.06 6.17ZM16.16 5.90C16.27 5.66 16.18 5.40 15.92 5.27C15.63 5.13 15.35 5.22 15.23 5.50C14.97 6.11 15.87 6.50 16.16 5.90ZM10.38 4.30C10.61 4.20 10.71 3.91 10.61 3.66C10.46 3.31 10.07 3.23 9.80 3.50C9.39 3.91 9.85 4.55 10.38 4.30ZM12.36 4.19C12.46 4.08 12.55 3.94 12.55 3.86C12.55 3.66 12.21 3.34 12 3.34C11.79 3.34 11.45 3.66 11.45 3.86C11.45 4.06 11.79 4.38 12 4.38C12.10 4.38 12.25 4.30 12.36 4.19ZM14.10 4.28C14.41 4.12 14.45 3.76 14.20 3.50C13.81 3.11 13.17 3.53 13.39 4.05C13.51 4.35 13.79 4.44 14.10 4.28Z"/>',
  tenis: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M10.22 22.93C6.20 22.30 2.79 19.41 1.51 15.55C1.13 14.38 0.89 12.98 1.06 12.85C1.10 12.81 1.35 12.77 1.64 12.74C3.99 12.54 6.38 11.58 8.21 10.11C10.79 8.05 12.46 4.92 12.74 1.64C12.77 1.35 12.81 1.10 12.85 1.06C12.98 0.89 14.38 1.13 15.56 1.52C18.80 2.58 21.42 5.20 22.48 8.44C22.87 9.62 23.11 11.02 22.94 11.15C22.90 11.19 22.65 11.23 22.36 11.26C20.01 11.46 17.60 12.43 15.80 13.88C13.21 15.97 11.54 19.08 11.26 22.36C11.24 22.64 11.19 22.89 11.16 22.93C11.09 23.02 10.78 23.01 10.22 22.93ZM12.51 22.93C12.38 22.77 12.50 21.67 12.77 20.65C13.79 16.66 16.99 13.57 21.02 12.68C21.95 12.47 22.79 12.40 22.93 12.51C23.07 12.63 22.99 13.57 22.74 14.63C21.70 18.97 18.10 22.26 13.65 22.93C13.03 23.02 12.59 23.02 12.51 22.93ZM1.21 11.55C0.97 11.49 0.94 11.21 1.07 10.35C1.80 5.53 5.53 1.80 10.35 1.07C10.97 0.98 11.41 0.98 11.49 1.07C11.60 1.21 11.53 2.05 11.32 2.98C10.37 7.23 7.06 10.48 2.77 11.37C2.47 11.43 2.06 11.49 1.86 11.51C1.66 11.52 1.45 11.55 1.40 11.55C1.34 11.56 1.26 11.56 1.21 11.55Z"/>',
  basket: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12.11 22.97C11.96 22.91 12.10 22.72 12.87 21.95C14.82 20 16.03 17.86 16.72 15.15C17.12 13.57 17.22 12.80 17.25 10.86C17.26 9.84 17.29 9.30 17.33 9.26C17.44 9.11 18.44 9.35 18.57 9.55C18.60 9.61 18.68 9.91 18.73 10.22C18.87 11.01 19.01 11.64 19.37 13C20.01 15.38 20.12 16.08 20.13 17.50C20.13 19.09 20.05 19.46 19.59 19.93C18.19 21.39 15.80 22.57 13.61 22.88C13.04 22.96 12.19 23.01 12.11 22.97ZM9.05 22.60C7.24 22.09 5.57 21.11 4.23 19.77C3.75 19.29 3.64 19.12 3.75 19C3.78 18.96 4.20 18.71 4.69 18.45C9.43 15.84 12.47 13.11 13.53 10.53C13.70 10.11 13.87 9.54 13.92 9.14C13.98 8.71 14.07 8.69 15.01 8.78C15.68 8.85 15.82 8.90 15.88 9.14C15.96 9.42 15.95 11.76 15.86 12.52C15.40 16.70 13.44 20.21 10.35 22.37C9.81 22.75 9.67 22.77 9.05 22.60ZM2.64 17.72C2.46 17.53 1.93 16.47 1.69 15.82C1.47 15.23 1.22 14.27 1.12 13.61C1.02 12.97 0.97 11.55 1.04 11.37C1.12 11.18 1.29 11.09 2.35 10.70C5.45 9.55 8.35 8.92 11.38 8.72C12.63 8.64 12.68 8.67 12.54 9.31C12.12 11.16 10.26 13.27 7.19 15.38C5.83 16.31 3.11 17.88 2.85 17.88C2.82 17.88 2.72 17.81 2.64 17.72ZM21.48 17.05C21.46 16.98 21.44 16.83 21.44 16.72C21.44 15.97 21.12 14.40 20.48 12.05C20.11 10.66 20.04 10.13 20.20 10.08C20.36 10.03 21.89 10.73 22.61 11.19C23 11.44 23.02 11.49 22.98 12.38C22.93 13.83 22.63 15.15 22.05 16.46C21.75 17.15 21.58 17.32 21.48 17.05ZM1.40 9.51C1.16 9.26 2.01 7.17 2.86 5.88C3.44 5.02 4.75 3.62 5.12 3.47C5.62 3.26 8.50 3.93 9.81 4.56C11.05 5.15 12.06 6.10 12.35 6.95C12.48 7.35 12.43 7.38 11.60 7.42C8.57 7.58 5.30 8.24 2.33 9.30C1.46 9.61 1.50 9.60 1.40 9.51ZM21.81 9.29C21.49 9.14 20.97 8.91 20.65 8.79C19.91 8.51 19.87 8.46 19.87 7.96C19.87 6.87 20.21 5.29 20.46 5.19C20.59 5.14 20.73 5.28 21.15 5.91C21.79 6.87 22.33 8.05 22.59 9.04C22.75 9.68 22.68 9.71 21.81 9.29ZM17.77 7.92C17.05 7.76 17.10 7.82 16.89 6.71C16.57 5.02 16.05 3.54 15.31 2.23C14.91 1.51 14.94 1.40 15.49 1.57C16.58 1.91 17.88 2.62 18.90 3.44C19.49 3.91 19.50 3.96 19.26 4.49C18.85 5.40 18.56 6.77 18.54 7.84C18.54 7.91 18.38 8.02 18.27 8.01C18.20 8.01 17.97 7.97 17.77 7.92ZM15.25 7.52C15.22 7.51 14.94 7.48 14.62 7.46C13.93 7.41 13.89 7.39 13.75 6.91C13.13 4.82 11.10 3.28 7.93 2.51C7.01 2.29 6.97 2.22 7.61 1.92C8.78 1.38 10.20 1.07 11.72 1.02C12.77 0.98 12.84 1 13.28 1.55C14.26 2.77 14.95 4.24 15.42 6.14C15.68 7.19 15.69 7.37 15.55 7.47C15.44 7.54 15.35 7.56 15.25 7.52Z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  gps: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.4l6-.8z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
};
SC.ico = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

// ---------- komponen kecil ----------
SC.avatar = (u, cls = '') => `<span class="av ${cls}" style="background:hsl(${(u.id * 47) % 360} 52% 29%)" aria-hidden="true">${esc(initials(u.name))}</span>`;
SC.tier = (t) => `<span class="tier t-${esc(t)}">${esc(t)}</span>`;
SC.fairClass = (s) => (s >= 78 ? 'fp-good' : s >= 62 ? 'fp-ok' : 'fp-bad');
SC.fairBadge = (f) => `<span class="fp-score ${SC.fairClass(f.score)}" title="Skor fair play dari ${f.n} penilaian"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/>${f.score >= 62 ? '<path d="M9 12l2 2 4-4"/>' : '<path d="M12 8v5M12 16.5v.01"/>'}</svg><span class="num">${f.score}</span> <span style="font-weight:650">${esc(f.label)}</span></span>`;
SC.tagPills = (tags) => tags.map((t) => `<span class="pill ${t.neg ? 'bad' : 'good'}">${esc(t.label)} · ${t.n}</span>`).join('');
SC.sportChips = (sel, act, only) => `<div class="chips" role="group" aria-label="Pilih olahraga">${SC.meta.sports.filter((s) => !only || only.includes(s.key))
  .map((s) => `<button type="button" class="chip" data-act="${act}" data-sport="${s.key}" aria-pressed="${s.key === sel}">${SC.ico(s.key)}${esc(s.name)}</button>`).join('')}</div>`;
SC.courtLines = () => '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#fff" stroke-width="1.4"><rect x="10" y="8" width="180" height="84" rx="3"/><path d="M100 8v84M10 30h180M10 70h180M55 30v40M145 30v40"/><circle cx="100" cy="50" r="9"/></svg>';
SC.empty = (title, text, cta = '') => `<div class="empty"><b>${esc(title)}</b><p>${text}</p>${cta ? `<div style="margin-top:16px">${cta}</div>` : ''}</div>`;
SC.defaultDate = () => (SC.meta.hour >= 21 ? addDays(SC.meta.today, 1) : SC.meta.today);

// ---------- API ----------
SC.api = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let data = null; try { data = await r.json(); } catch { /* kosong */ }
  if (!r.ok) { const e = new Error((data && data.error) || 'Terjadi kesalahan jaringan'); e.status = r.status; e.code = data && data.code; throw e; }
  return data;
};
SC.refreshMe = async () => {
  const d = await SC.api('GET', '/api/me');
  SC.me = d.guest ? null : d;
  if (SC.me && SC.me.lat != null && (!SC.loc || SC.loc.src !== 'gps')) SC.loc = { lat: SC.me.lat, lng: SC.me.lng, label: SC.me.area, src: 'profile' };
  if (!SC.me && SC.loc && SC.loc.src === 'profile') SC.loc = null;
  SC.renderChrome();
};
SC.requireLogin = () => {
  if (SC.me) return true;
  location.hash = '#/login?next=' + encodeURIComponent(location.hash.slice(1) || '/');
  return false;
};

// ---------- tema ----------
const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>';
SC.setTheme = (t) => {
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('sc-theme', t); } catch { /* abaikan */ }
  const b = $('#theme-btn');
  b.innerHTML = t === 'dark' ? ICON_SUN : ICON_MOON;
  b.setAttribute('aria-label', t === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap');
  b.title = b.getAttribute('aria-label');
};

// ---------- chrome (nav, user) ----------
const I = {
  courts: '<path d="M3 7h18v10H3zM12 7v10M3 12h18"/>',
  spar: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.7 6 5.5"/>',
  matches: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.4l6-.8z"/>',
  bookings: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  board: '<path d="M7 20V10M12 20V4M17 20v-7"/>',
};
const NAV = [['/courts', 'Lapangan', 'courts'], ['/sparring', 'Sparring', 'spar'], ['/matches', 'Pertandingan', 'matches'], ['/bookings', 'Booking', 'bookings'], ['/leaderboard', 'Peringkat', 'board']];
SC.renderChrome = () => {
  const cur = SC.path || '/';
  const active = (p) => (cur === p || cur.startsWith(p + '/') ? ' aria-current="page"' : '');
  $('#nav').innerHTML = NAV.map(([p, l]) => `<a href="#${p}"${active(p)}>${l}</a>`).join('');
  $('#tabbar').innerHTML = NAV.map(([p, l, ic]) => `<a href="#${p}"${active(p)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[ic]}</svg>${l === 'Pertandingan' ? 'Laga' : l}</a>`).join('');
  $('#user-slot').innerHTML = SC.me
    ? `<a class="user-chip" href="#/profile" aria-label="Profil ${esc(SC.me.name)}">${SC.avatar(SC.me, 'sm')}<span class="nm">${esc(SC.me.name.split(' ')[0])}</span></a>`
    : '<a class="btn primary sm" href="#/login">Masuk</a>';
};

// ---------- toast & modal ----------
SC.toast = (msg, bad = false) => {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
  const box = $('#toasts');
  while (box.children.length >= 2) box.firstChild.remove();
  box.appendChild(t);
  // Timer berhenti saat disorot mouse atau tab disembunyikan, supaya pesan tidak hilang sebelum terbaca.
  let left = 3500, start = 0, timer = 0;
  const run = () => { clearTimeout(timer); start = Date.now(); timer = setTimeout(dismiss, left); };
  const pause = () => { clearTimeout(timer); left -= Date.now() - start; };
  const onVis = () => (document.hidden ? pause() : run());
  function dismiss() { document.removeEventListener('visibilitychange', onVis); t.classList.add('out'); setTimeout(() => t.remove(), 160); }
  t.addEventListener('mouseenter', pause); t.addEventListener('mouseleave', run);
  document.addEventListener('visibilitychange', onVis);
  run();
};
SC.modal = ({ title, body, actions = [], onOpen }) => {
  const prev = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal" data-lenis-prevent role="dialog" aria-modal="true" aria-labelledby="m-title"><header><h2 id="m-title" style="font-size:1.3rem">${esc(title)}</h2><button class="x" type="button" aria-label="Tutup" data-close>&times;</button></header><div class="m-body">${body}</div><div class="err" id="m-err" role="alert"></div><footer></footer></div>`;
  const box = $('.modal', ov), foot = $('footer', ov);
  const close = () => {
    if (ov.classList.contains('closing')) return;
    document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus();
    ov.classList.add('closing'); setTimeout(() => ov.remove(), 140); // keluar lebih cepat dari masuk
  };
  const setErr = (m) => { $('#m-err', ov).textContent = m || ''; };
  const ctx = { close, box, setErr };
  for (const a of actions) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + (a.cls || ''); b.textContent = a.label;
    b.addEventListener('click', async () => {
      if (!a.onClick) return close();
      b.disabled = true; setErr('');
      try { await a.onClick(ctx); } catch (e) { setErr(e.message); }
      b.disabled = false;
    });
    foot.appendChild(b);
  }
  if (!actions.length) foot.remove();
  function onKey(e) {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const f = $$('button:not([disabled]), input, select, textarea, a[href]', box).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', onKey);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  $('#modal-root').appendChild(ov);
  if (onOpen) onOpen(ctx);
  (box.querySelector('input,select,.opt input') || foot?.querySelector('button.primary') || box.querySelector('button')).focus();
  return ctx;
};

// ---------- lokasi ----------
SC.areaOptions = (sel) => SC.meta.areas.map((a) => `<option value="${esc(a.name)}"${a.name === sel ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
SC.useGps = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) return reject(new Error('Browser tidak mendukung geolokasi'));
  navigator.geolocation.getCurrentPosition(
    (p) => { SC.loc = { lat: p.coords.latitude, lng: p.coords.longitude, label: 'Lokasi GPS', src: 'gps' }; resolve(SC.loc); },
    () => reject(new Error('Izin lokasi ditolak. Pilih area secara manual.')), { timeout: 8000 });
});
SC.setAreaLoc = (name) => {
  const a = SC.meta.areas.find((x) => x.name === name);
  if (a) SC.loc = { lat: a.lat, lng: a.lng, label: a.name, src: 'area' };
};

// ---------- router ----------
SC.view = (html) => { $('#main').innerHTML = html; };
SC.route = async () => {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  SC.path = path; SC.query = Object.fromEntries(new URLSearchParams(qs || ''));
  SC.renderChrome();
  const key = Object.keys(SC.routes).find((k) => k === path || (k.endsWith('/*') && path.startsWith(k.slice(0, -1))));
  const token = (SC.routeToken = (SC.routeToken || 0) + 1);
  SC.view('<div class="empty">Memuat…</div>');
  SC.lenis ? SC.lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
  try {
    if (!key) { SC.view(SC.empty('Halaman tidak ditemukan', 'Alamat yang kamu buka tidak ada.', '<a class="btn primary" href="#/">Ke beranda</a>')); return; }
    await SC.routes[key](path);
    if (token !== SC.routeToken) return;
  } catch (e) {
    if (token !== SC.routeToken) return;
    if (e.status === 401) { SC.me = null; SC.renderChrome(); SC.requireLogin(); return; }
    SC.view(SC.empty('Terjadi kesalahan', esc(e.message), '<button class="btn" data-act="reload">Coba lagi</button>'));
  }
  if (token === SC.routeToken && SC.motion) SC.motion();
  $('#main').focus({ preventScroll: true });
};
SC.actions.reload = () => SC.route();

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = SC.actions[el.dataset.act];
  if (!fn) return;
  const r = fn(el, e);
  if (r && r.catch) r.catch((err) => SC.toast(err.message, true));
});
// Elemen non-tombol berperan tombol (mis. titik radar) juga bisa dipicu Enter/Spasi.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('[role="button"][data-act]');
  if (!el || el.tagName === 'BUTTON') return;
  e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
document.addEventListener('change', (e) => { const el = e.target.closest('[data-chg]'); if (el && SC.onChange[el.dataset.chg]) SC.onChange[el.dataset.chg](el, e); });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-inp]'); if (el && SC.onInput[el.dataset.inp]) SC.onInput[el.dataset.inp](el, e); });
