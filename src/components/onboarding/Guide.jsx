import { useId } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SparklesIcon } from '@heroicons/react/24/outline';
import useAuth from '../../hooks/useAuth';
import { guideCopy } from './guideCopy';
import { useGuide } from './guideStore';
import './guide.css';

function useLabels() {
  const { i18n } = useTranslation();
  return guideCopy[(i18n.resolvedLanguage || i18n.language || 'en').split('-')[0]] || guideCopy.en;
}

function focusTarget(id) {
  if (id) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
}

const options = [['explore', '/products'], ['sell', '/choose-seller-type'], ['find', '/findit/dashboard']];
const safeWelcomeRoutes = new Set(['/', '/products', '/food-market', '/services', '/courses', '/findit', '/findit/dashboard', '/help']);

export function WelcomeGuide() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { progress, busy, failed, save } = useGuide();
  const labels = useLabels();
  if (progress?.step !== 'welcome' || !safeWelcomeRoutes.has(pathname)) return null;
  const name = String(user?.name || '').trim().split(/\s+/u)[0];
  const firstName = name.includes('@') ? '' : Array.from(name).slice(0, 40).join('');
  return <aside className="rif-guide rif-guide--welcome container" aria-labelledby="rif-guide-welcome">
    <div className="rif-guide__badge"><SparklesIcon aria-hidden="true" />{labels.label}</div>
    <h2 id="rif-guide-welcome" tabIndex={-1}>{labels.welcome}{firstName && <>{labels === guideCopy.ar ? '، ' : ', '}<bdi>{firstName}</bdi></>}</h2>
    <p>{labels.question}</p>
    <div className="rif-guide__actions">
      {options.map(([choice, path]) => <button type="button" className="rif-guide__action" key={choice} disabled={busy}
        onClick={async () => { if (await save({ action: 'choose', choice })) navigate(path); }}>{labels[choice]}</button>)}
      <button type="button" className="rif-guide__quiet" disabled={busy} onClick={() => save({ action: 'skip' })}>{labels.skip}</button>
    </div>
    {failed && <p className="rif-guide__error" role="status">{labels.failed}</p>}
  </aside>;
}

export function GuideHint({ step, alternateStep, tip, id, button = 'next', next, target, to, title, description, optionalLink }) {
  const { progress, busy, failed, save } = useGuide();
  const navigate = useNavigate();
  const labels = useLabels();
  const heading = useId();
  const current = progress?.step;
  if (tip ? (!current?.startsWith('explore_') || progress.tips.includes(tip)) : (!current || (current !== step && current !== alternateStep))) return null;
  const [headingText, body] = labels[tip || step];
  return <aside className="rif-guide rif-guide--hint" id={id} tabIndex={id ? -1 : undefined} aria-labelledby={heading}>
    <SparklesIcon className="rif-guide__icon" aria-hidden="true" />
    <div className="rif-guide__content"><h3 id={heading}>{labels[title] || headingText}</h3><p>{labels[description] || body}</p>
      <div className="rif-guide__actions">
        {tip && <button type="button" className="rif-guide__action" disabled={busy} onClick={() => save({ action: 'tip', tip })}>{labels.done}</button>}
        {!tip && next && <button type="button" className="rif-guide__action" disabled={busy} onClick={async () => {
          if (await save({ action: next, step: current })) {
            if (to) navigate(to);
            else focusTarget(target);
          }
        }}>{labels[button]}</button>}
        {!tip && !next && to && <Link className="rif-guide__action" to={to}>{labels[button]}</Link>}
        {optionalLink && <Link className="rif-guide__quiet" to={optionalLink}>{labels.manage}</Link>}
        {!tip && <button type="button" className="rif-guide__quiet" disabled={busy} onClick={() => save({ action: 'skip' })}>{labels.later}</button>}
      </div>
      {failed && <p className="rif-guide__error" role="status">{labels.failed}</p>}
    </div>
  </aside>;
}

export function GuideFromHelp() {
  const { user } = useAuth();
  const { busy, failed, save } = useGuide();
  const labels = useLabels();
  return <section className="rif-guide rif-guide--hint">
    <SparklesIcon className="rif-guide__icon" aria-hidden="true" />
    <div className="rif-guide__content"><h3>{labels.label}</h3><p>{labels.help}</p>
      {user ? <button type="button" className="rif-guide__action" disabled={busy}
        onClick={async () => { if (await save({ action: 'restart' })) focusTarget('rif-guide-welcome'); }}>{labels.restart}</button>
        : <Link className="rif-guide__action" to="/login?next=%2Fhelp">{labels.restart}</Link>}
      {failed && <p className="rif-guide__error" role="status">{labels.failed}</p>}
    </div>
  </section>;
}

export function GuidePreview({ title, description }) {
  const { progress } = useGuide();
  const labels = useLabels();
  if (progress?.step !== 'sell_preview') return null;
  return <details className="rif-guide rif-guide__preview">
    <summary>{labels.previewTitle}</summary>
    <strong dir="auto">{title?.trim() || labels.previewEmpty}</strong>
    {description?.trim() && <p dir="auto">{description}</p>}
  </details>;
}

const sellerSections = { product: 'products', mida: 'food-market', course: 'courses', service: 'services' };
export function SellerWorkspaceGuide({ sellerType }) {
  const { pathname } = useLocation();
  const { progress } = useGuide();
  const section = sellerSections[sellerType];
  const root = '/seller/dashboard';
  const workspace = section ? `${root}/${section}` : null;
  if (!workspace || ![root, `${root}/overview`, workspace].includes(pathname)) return null;
  if (progress?.step === 'sell_setup') return <GuideHint step="sell_setup" next="advance" button="openEditor" to={`${workspace}/add`} />;
  if (progress?.step === 'sell_manage') return <GuideHint step="sell_manage" next="advance" button="done" optionalLink={pathname !== workspace ? workspace : undefined} />;
  return <GuideHint step="sell_create" alternateStep="sell_preview" button="openEditor" to={`${workspace}/add`} />;
}
