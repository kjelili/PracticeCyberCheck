/**
 * End-of-support dates for software common in GP practices. Checked 16 December 2026 against Microsoft's
 * lifecycle pages (learn.microsoft.com/lifecycle). Review every quarter and bump LIFECYCLE_CHECKED.
 * `end` = last day of security updates (local date). null = no fixed end (supported while kept updated).
 */
export const LIFECYCLE_CHECKED = '2026-12-16'
export const LIFECYCLE_SOURCE = 'https://learn.microsoft.com/en-us/lifecycle/'

export interface Product { id: string; name: string; group: string; end: string | null; note?: string; esu?: string }

export const PRODUCTS: Product[] = [
  // Windows desktop
  { id: 'win11-26h1', group: 'Windows', name: 'Windows 11 26H1 (Home, Pro)', end: '2028-03-14' },
  { id: 'win11-25h2-hp', group: 'Windows', name: 'Windows 11 25H2 (Home, Pro)', end: '2027-10-12' },
  { id: 'win11-25h2-ent', group: 'Windows', name: 'Windows 11 25H2 (Enterprise, Education)', end: '2028-10-10' },
  { id: 'win11-24h2-hp', group: 'Windows', name: 'Windows 11 24H2 (Home, Pro)', end: '2026-10-13', note: 'Upgrade to 25H2 through Windows Update.' },
  { id: 'win11-24h2-ent', group: 'Windows', name: 'Windows 11 24H2 (Enterprise, Education)', end: '2027-10-12' },
  { id: 'win11-23h2-hp', group: 'Windows', name: 'Windows 11 23H2 (Home, Pro)', end: '2025-11-11', note: 'Upgrade to 25H2 through Windows Update.' },
  { id: 'win11-23h2-ent', group: 'Windows', name: 'Windows 11 23H2 (Enterprise, Education)', end: '2026-11-10' },
  { id: 'win11-ltsc-2024', group: 'Windows', name: 'Windows 11 Enterprise LTSC 2024', end: '2029-10-09' },
  { id: 'win10-22h2', group: 'Windows', name: 'Windows 10 22H2 (Home, Pro, Enterprise)', end: '2025-10-14', esu: 'Supported only while enrolled in paid Extended Security Updates (ESU) and still receiving updates.', note: 'Replace or upgrade to Windows 11. If you rely on ESU, keep the enrolment evidence.' },
  { id: 'win10-ltsc-2021', group: 'Windows', name: 'Windows 10 Enterprise LTSC 2021', end: '2027-01-12' },
  { id: 'win81', group: 'Windows', name: 'Windows 8.1', end: '2023-01-10' },
  { id: 'win7', group: 'Windows', name: 'Windows 7', end: '2020-01-14' },
  // Servers
  { id: 'srv2022', group: 'Windows Server', name: 'Windows Server 2022', end: '2031-10-14' },
  { id: 'srv2019', group: 'Windows Server', name: 'Windows Server 2019', end: '2029-01-09' },
  { id: 'srv2016', group: 'Windows Server', name: 'Windows Server 2016', end: '2027-01-12', esu: 'Supported after January 2027 only while enrolled in paid ESU.' },
  { id: 'srv2012', group: 'Windows Server', name: 'Windows Server 2012 / 2012 R2', end: '2026-10-13', note: 'The final year of paid ESU ended in October 2026.' },
  // Office
  { id: 'm365', group: 'Office', name: 'Microsoft 365 Apps (subscription)', end: null, note: 'Supported while kept updated on a supported version of Windows.' },
  { id: 'office-ltsc-2024', group: 'Office', name: 'Office 2024 / Office LTSC 2024', end: '2029-10-09' },
  { id: 'office-2021', group: 'Office', name: 'Office 2021 / Office LTSC 2021', end: '2026-10-13' },
  { id: 'office-2019', group: 'Office', name: 'Office 2019', end: '2025-10-14' },
  { id: 'office-2016', group: 'Office', name: 'Office 2016', end: '2025-10-14' },
  { id: 'exchange-2016-2019', group: 'Office', name: 'Exchange Server 2016 or 2019', end: '2025-10-14' },
  { id: 'sql-2016', group: 'Office', name: 'SQL Server 2016', end: '2026-07-14' },
  { id: 'sharepoint-2016-2019', group: 'Office', name: 'SharePoint Server 2016 or 2019', end: '2026-07-14' },
]

export const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]))
