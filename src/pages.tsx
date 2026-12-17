export function Privacy() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Privacy notice</h1>
      <p className="sub">Last updated 15 December 2026</p>
      <h2>Summary</h2>
      <p>PracticeSecure Check does not collect, send or store any of your answers on a server. Everything you enter stays in your own web browser on your own device.</p>
      <h2>What is stored, and where</h2>
      <ul>
        <li><strong>Your answers, owners, due dates and practice details</strong> are saved in your browser's local storage so you can come back later. They never leave your device unless you choose <em>Save to file</em> or <em>Download PDF action plan</em>, which create files on your own computer.</li>
        <li><strong>No patient data.</strong> The tool never asks for patient information. Please don't type any into the free-text fields.</li>
        <li><strong>No cookies, analytics or advertising trackers</strong> are used.</li>
        <li><strong>Email spoofing check:</strong> when you use it, the domain name you type (for example riversidesurgery.co.uk) is sent to Cloudflare's public DNS service, or Google's if Cloudflare is unavailable, to read its public DNS records. Nothing else is sent. These services' own privacy policies apply to that lookup.</li>
        <li><strong>DMARC report reader:</strong> report files you choose are read inside your browser and never uploaded. If you press "Look up server names", the sending servers' IP addresses from those reports (mail servers, not people) are sent to Cloudflare's DNS service to find their names.</li>
        <li><strong>Asset register:</strong> your device and software list stays on this device with your other answers.</li>
        <li><strong>Outage drill and emergency contacts</strong> are stored in your browser like your answers, and in files you choose to save.</li>
      </ul>
      <h2>Hosting</h2>
      <p>The website files are served by our hosting provider (Vercel). Like any web host, it may keep short-lived technical logs, such as IP address and time of request, to run and secure the service. We don't use these logs to identify you.</p>
      <h2>Removing your data</h2>
      <p>Choose <em>Start again</em> to clear your answers, or clear this site's data in your browser settings.</p>
      <h2>Contact</h2>
      <p>Phone <a href="tel:+447936954484">+44 7936 954484</a> or email <a href="mailto:contact@kjelili.com">contact@kjelili.com</a>. If you contact us, we use your name and contact details only to reply to you, and we keep them no longer than we need to.</p>
      <p><a href="#">Back to the assessment</a></p>
    </main>
  )
}

export function AccessibilityStatement() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Accessibility statement</h1>
      <p className="sub">Last updated 10 December 2026</p>
      <p>We want as many people as possible to be able to use PracticeSecure Check. You should be able to:</p>
      <ul>
        <li>use the whole assessment with a keyboard only</li>
        <li>use it with a screen reader, such as NVDA, JAWS or VoiceOver</li>
        <li>zoom up to 400% without text spilling off the screen</li>
        <li>use it on a phone, tablet or computer</li>
      </ul>
      <h2>Compliance status</h2>
      <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. Every release is tested automatically with the axe accessibility engine. We haven't yet had an independent manual audit.</p>
      <h2>Known limitations</h2>
      <ul>
        <li>The generated PDF action plan is not yet a fully tagged, accessible PDF. All of its content is also available on the web page.</li>
      </ul>
      <h2>Feedback</h2>
      <p>If you find a problem, email <a href="mailto:contact@kjelili.com">contact@kjelili.com</a> or phone <a href="tel:+447936954484">+44 7936 954484</a>. We aim to reply within 5 working days.</p>
      <p><a href="#">Back to the assessment</a></p>
    </main>
  )
}
