import React, { useState } from 'react';
import { PROFILE_BIO, PROFILE_SKILLS, SOCIAL_LINKS } from '../../constants';
import { trackEvent } from '../../lib/analytics';
import { getAnalyticsPreference } from '../../lib/analyticsPrivacy';
import { updateAnalyticsOptOut } from '../../lib/posthog';
import './mat-profile.css';

/** The mat shows the same profile as the classic site; the portrait remains on the stage. */
export default function MatProfile() {
  const [optedOut, setOptedOut] = useState(() => getAnalyticsPreference() === 'opted_out');
  const toggleAnalytics = () => {
    const next = !optedOut;
    setOptedOut(next);
    updateAnalyticsOptOut(next, true);
  };

  return (
    <section className="mat-profile" aria-labelledby="mat-profile-title">
      <p className="mat-profile-kicker">PROFILE · ADI AGARWAL</p>
      <h2 id="mat-profile-title">Hello, I’m Adi.</h2>
      <p className="mat-profile-subtitle">Product Management · AI Product Development · Product Analytics</p>
      <div className="mat-profile-bio">{PROFILE_BIO.split('\n\n').map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
      <h3>Core toolkit</h3>
      <ul className="mat-profile-skills">{PROFILE_SKILLS.map((skill) => <li key={skill}>{skill}</li>)}</ul>
      <div className="mat-profile-links">
        <a
          href={SOCIAL_LINKS.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('outbound_link_clicked', { destination: SOCIAL_LINKS.linkedin, label: 'linkedin', surface: 'mat_profile' })}
        >
          LinkedIn ↗
        </a>
        <a
          href={SOCIAL_LINKS.resume}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('resume_downloaded', { source: 'mat_profile' })}
        >
          View résumé ↗
        </a>
      </div>
      <div className="mat-profile-privacy">
        <span>I can see how visitors use this site, without names.</span>
        <button
          type="button"
          className="mat-profile-opt"
          onClick={toggleAnalytics}
        >
          {optedOut ? 'Count me again' : 'Don’t count me'}
        </button>
      </div>
    </section>
  );
}
