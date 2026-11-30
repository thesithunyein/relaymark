import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, FileCheck2 } from 'lucide-react'
import { signoffDeployment } from './chain'
import { ReceiptLookup } from './Verify'

const steps = [
  { title: 'Record the exact text', text: 'You or your agent drafts it. Only its fingerprint goes on-chain.' },
  { title: 'Agent IDs sign it', text: 'One reviewer approves, or anyone with an Agent ID signs from a shared link.' },
  { title: 'Publish with proof', text: 'Anyone can check the published text, no wallet needed.' },
]

export function Landing() {
  return <div className="landing">
    <section className="launch-board" aria-labelledby="home-title">
      <div className="launch-primary">
        <h1 id="home-title">AI agents shouldn’t publish alone.</h1>
        <p className="launch-summary">Get verified Agent ID sign-off on the exact text before it goes live.</p>
        <div className="workspace-actions launch-actions">
          {signoffDeployment && <Link to="/signoffs/new" className="button primary">Start a sign-off <ArrowRight size={17} aria-hidden="true" /></Link>}
          <Link to="/new" className={signoffDeployment ? 'button secondary' : 'button primary'}>Request approval <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <p className="board-note"><BadgeCheck size={15} aria-hidden="true" /> Every signature is checked against the Agent ID registry on BNB Smart Chain.</p>
      </div>

      <section className="lookup-card" aria-labelledby="lookup-title">
        <div className="lookup-heading">
          <div>
            <h2 id="lookup-title">Verify a receipt</h2>
            <p>Check published text against an approval.</p>
          </div>
          <FileCheck2 className="lookup-art" size={27} aria-hidden="true" />
        </div>
        <ReceiptLookup embedded />
        <p className="board-note">No wallet needed to verify.</p>
      </section>

      <section className="landing-workflow" aria-labelledby="workflow-title">
        <div className="workflow-heading">
          <h2 id="workflow-title">How it works</h2>
          <Link to="/docs" className="inline-link">Read the guide <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <ol className="workflow-list">
          {steps.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>
    </section>
  </div>
}
