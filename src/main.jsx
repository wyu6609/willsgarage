import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeftRight, CarFront, ClipboardList, HeartPulse, ShieldCheck, Plus, Check, AlertCircle } from 'lucide-react'
import { BASE_ODO, BASE_DATE, ANNUAL_MILES, records, dealerVisits, dealerCounts } from './data'
import { forecast, Modal, Facts } from './ui'
import { Overview, ServicePlan } from './Overview'
import { ServiceLog } from './ServiceLog'
import { Health, Coverage } from './Archive'
import './style.css'
import './hostInsets.css'
import { read, persist } from './storage'
import { garageBase, parseRoute, routePath } from './routes.js'

import { carFromLocation, modelUrl } from './camry/config.js'
import { CAMRY_ODO, camryReading, camryForecast, camryHistory } from './camry/records.js'
import './viewer.css'
import './exploded.css'
import './drive.css'
import './garageDock.css'
import './camry/camry.css'

function currentCar(route) {
  // Old unqualified service bookmarks belong to Pearl.
  return carFromLocation(location, route === 'overview' || route === 'exploded' ? read('car') : 'rav4')
}

const sections = [
  ['overview', 'Overview', 'Pearl', CarFront],
  ['maintenance', 'Service log', 'Service log', ClipboardList],
  ['health', 'Vehicle health', 'Health', HeartPulse],
  ['recall', 'Recall & coverage', 'Recall', ShieldCheck],
]
function readRoute() {
  const { route } = parseRoute(location)
  const path = routePath(route)
  // Retire old #maintenance etc. in place without adding a second Back stop.
  if (location.hash || location.pathname !== path) {
    history.replaceState(history.state, '', path + location.search)
  }
  return route
}

function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function Header({ section, add, navigate, car, changeCar }) {
  const camry = car === 'camry'
  function link(id) {
    return {
      href: modelUrl(routePath(id), car),
      onClick(event) {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate(id)
      },
    }
  }
  return (
    <header>
      <div className="header-inner">
        <a className="brand" {...link('overview')}>
          <span>
            <img alt="" src={garageBase + 'icons/pearl-180.png?v=white'} />
          </span>
          Will’s Garage
        </a>
        <nav aria-label="Garage">
          {sections.map(([id, full, short, Icon]) => (
            <a key={id} {...link(id)} aria-current={section === id ? 'page' : undefined}>
              <Icon size={22} />
              <span className="full">{full}</span>
              <span className="short">{id === 'overview' && camry ? 'Camry' : short}</span>
            </a>
          ))}
        </nav>
        {section === 'overview' ? (
          <button type="button" className="secondary add wg-swap"
            title={camry ? 'Switch to RAV4 Hybrid' : 'Switch to Camry TRD'}
            onClick={() => changeCar(camry ? 'rav4' : 'camry')}>
            <ArrowLeftRight size={17} /> {camry ? 'RAV4 Hybrid' : 'Camry TRD'}
          </button>
        ) : <button className="primary add" onClick={add}>
          <Plus size={18} strokeWidth={2.1} />
          Log service
        </button>}
      </div>
    </header>
  )
}
const modalTitles = {
  next: 'Next service',
  entry: 'Log service',
  mileage: 'Update mileage',
  visits: 'Dealer visits',
  remove: 'Remove entry?',
}
function App() {
  const [route, setRoute] = useState(readRoute)
  const [car, setCar] = useState(() => currentCar(route))
  const inspecting = route === 'exploded'
  const section = inspecting ? 'overview' : route
  // Only a full page load on Overview should start the intro.
  const [showIntro, setShowIntro] = useState(route === 'overview')
  const camry = car === 'camry'
  const odoKey = camry ? 'camryOdo' : 'odo'
  const recordsKey = camry ? 'camryRecords' : 'custom'
  const [readings, setReadings] = useState(() => ({
    odo: read('odo', { miles: BASE_ODO, date: BASE_DATE, annual: ANNUAL_MILES }),
    camryOdo: read('camryOdo', CAMRY_ODO),
  }))
  const [logs, setLogs] = useState(() => ({
    custom: read('custom', []),
    camryRecords: camryHistory(read('camryRecords', [])),
  }))
  const odo = readings[odoKey], custom = logs[recordsKey]
  const setOdo = value => setReadings(prev => ({ ...prev, [odoKey]: value }))
  const setCustom = value => setLogs(prev => ({ ...prev, [recordsKey]: value }))
  const [modal, open] = useState(null)
  const [toast, message] = useState('')
  const [initialId, focusRow] = useState(null)
  const [removal, selectRemoval] = useState(null)
  const [revision, refresh] = useState(0)
  const all = camry ? camryHistory(custom) : [...custom, ...records].sort((a, b) => b.date.localeCompare(a.date))
  const plan = camry ? camryForecast(odo, custom) : forecast(odo, custom)
  const close = () => open(null)
  function syncRoute() {
    const next = readRoute()
    const vehicle = currentCar(next)
    setCar(vehicle)
    selectRemoval(null)
    persist('car', vehicle)
    setShowIntro(false)
    setRoute(next)
    close()
    if (next !== 'exploded') window.scrollTo(0, 0)
  }
  function changeCar(vehicle) {
    history.pushState(null, '', modelUrl(routePath('overview'), vehicle))
    syncRoute()
  }
  function navigate(next) {
    if (next !== route) {
      history.pushState({ inspectionFromGarage: next === 'exploded' }, '', modelUrl(routePath(next), car))
    }
    syncRoute()
  }
  function exitInspection() {
    if (history.state?.inspectionFromGarage) return history.back()
    // Direct links have no in-app page behind them.
    history.replaceState(null, '', modelUrl(routePath('overview'), car))
    syncRoute()
  }
  useEffect(() => {
    // Preserve the initial vehicle when navigating back to an unqualified URL.
    if (!new URLSearchParams(location.search).has('car')) {
      const url = new URL(location.href)
      url.searchParams.set('car', car)
      history.replaceState(history.state, '', url)
    }
    persist('car', car)
    window.addEventListener('popstate', syncRoute)
    window.addEventListener('hashchange', syncRoute)
    return () => {
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('hashchange', syncRoute)
    }
  }, [])
  useEffect(() => {
    const title = inspecting ? 'Exploded view' : sections.find(([id]) => id === section)[1]
    const model = car === 'camry' ? 'Camry TRD' : 'RAV4 Hybrid'
    document.title = (route === 'overview' ? model : title + ' · ' + model) + ' | Will’s Garage'
  }, [route, car])
  useEffect(() => {
    if (section !== 'maintenance') focusRow(null)
  }, [section])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => message(''), 3800)
      return () => clearTimeout(t)
    }
  }, [toast])
  function openRecord(id) {
    close()
    focusRow(id)
    refresh((v) => v + 1)
    if (section !== 'maintenance') navigate('maintenance')
  }
  function saveMileage(e) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const miles = Number(data.get('miles')),
      annual = Number(data.get('annual'))
    const next = { miles, annual: annual || null, date: data.get('date') }
    const saved = persist(odoKey, next)
    setOdo(next)
    close()
    message(
      saved
        ? 'Mileage updated on this device'
        : 'Storage unavailable. Changes will only last for this session.',
    )
  }
  function saveEntry(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    const { type, date, title, shop, notes } = fields
    const odoValue = fields.odo === '' ? null : Number(fields.odo)
    const entry = {
      id: Date.now(),
      custom: true,
      status: 'Owner logged',
      title: title.trim(),
      shop: shop.trim(),
      place: '',
      type,
      date,
      odo: odoValue,
      amount: fields.amount === '' ? null : Number(fields.amount),
      items: notes.trim().split('\n').filter(Boolean),
      note: 'Manually entered on this device.',
      image: type === 'Tires' ? 'tire' : type === 'Recall' ? 'hybrid' : 'oil',
    }
    const next = [entry, ...custom]
    let saved = persist(recordsKey, next)
    setCustom(next)
    const updated = camry ? camryReading(odo, entry)
      : odoValue != null && odoValue > odo.miles && date >= odo.date ? { ...odo, miles: odoValue, date } : odo
    if (updated !== odo) {
      saved = persist(odoKey, updated) && saved
      setOdo(updated)
    }
    openRecord(entry.id)
    message(
      saved ? 'Service saved on this device' : 'Storage unavailable. Export new records before closing.',
    )
  }
  function deleteEntry() {
    const next = custom.filter((r) => r.id !== removal)
    const saved = persist(recordsKey, next)
    setCustom(next)
    close()
    message(
      saved ? 'Personal entry removed' : 'Storage unavailable. Change only applies to this session.',
    )
  }
  function exportLog() {
    const blob = new Blob(
      [JSON.stringify({ vehicle: camry ? '2022 Toyota Camry TRD' : 'Pearl · 2022 RAV4 Hybrid SE', mileage: odo, records: all }, null, 2)],
      { type: 'application/json' },
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = camry ? 'camry-trd-maintenance.json' : 'pearl-maintenance.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const edit = () => open('mileage')
  return (
    <>
      <Header navigate={navigate} section={section} add={() => open('entry')} car={car} changeCar={changeCar} />
      <main key={section}>
        {section === 'overview' && (
          <Overview
            car={car}
            showIntro={showIntro}
            inspecting={inspecting}
            enterInspection={() => navigate('exploded')}
            exitInspection={exitInspection}
            covered={!!modal}
            plan={plan}
            odo={odo}
            open={open}
            edit={edit}
          />
        )}
        {section === 'maintenance' && (
          <ServiceLog
            key={revision}
            car={car}
            records={all}
            download={exportLog}
            open={open}
            initialId={initialId}
            remove={(id) => {
              selectRemoval(id)
              open('remove')
            }}
          />
        )}
        {section === 'health' && <Health car={car} records={all} open={open} odo={odo} openRecord={openRecord} />}
        {section === 'recall' && <Coverage car={car} records={all} open={open} odo={odo} openRecord={openRecord} />}
      </main>
      {toast && (
        <div role="status" className="toast">
          {toast.startsWith('Storage') ? <AlertCircle size={18} /> : <Check size={18} />}
          {toast}
        </div>
      )}
      {modal && (
        <Modal key={modal} title={modalTitles[modal]} close={close}>
          {modal === 'next' && !plan && <>
            <p>Log a maintenance visit with its mileage and enter a current odometer reading to start your Camry forecast.</p>
            <div className="actions">
              <button className="secondary" onClick={edit}>Update mileage</button>
              <button className="primary" onClick={() => open('entry')}>Log service</button>
            </div>
          </>}
          {modal === 'next' && plan && <ServicePlan plan={plan} odo={odo} edit={edit} openRecord={openRecord} />}
          {modal === 'visits' && (
            <>
              <Facts
                items={[
                  ...dealerCounts,
                  ['Confirmed dealer visits', dealerVisits.length],
                  ['Personal entries', custom.length],
                ]}
              />
              <p className="muted">
                Toyota Service History confirms these visits, including campaign 25TD01. The dates use
                years from dated records and the mileage sequence. Purchases, estimates and independent
                work are separate.
              </p>
            </>
          )}
          {modal === 'mileage' && (
            <form onSubmit={saveMileage}>
              <label>
                Odometer (mi)
                <input
                  name="miles"
                  type="number"
                  inputMode="numeric"
                  required
                  min="0"
                  max="9999999"
                  defaultValue={odo.miles ?? ''}
                />
              </label>
              <label>
                Reading date
                <input name="date" type="date" required defaultValue={odo.date || today()} />
              </label>
              <label>
                Estimated miles per year
                <input
                  name="annual"
                  required={!camry}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="999999"
                  defaultValue={odo.annual ?? ''}
                />
              </label>
              <p className="muted">This reading updates the service forecast in this browser.</p>
              <button className="primary wide" type="submit">
                Save mileage
              </button>
            </form>
          )}
          {modal === 'entry' && (
            <form onSubmit={saveEntry}>
              <label>
                Service title
                <input name="title" required pattern=".*\S.*" maxLength={90} />
              </label>
              <label>
                Shop or dealership
                <input name="shop" required pattern=".*\S.*" maxLength={90} />
              </label>
              <div className="fields">
                <label>
                  Date
                  <input name="date" required type="date" defaultValue={today()} />
                </label>
                <label>
                  Odometer (mi)
                  <input
                    type="number"
                    name="odo"
                    inputMode="numeric"
                    min="0"
                    max="9999999"
                    defaultValue={odo.miles}
                  />
                </label>
              </div>
              <div className="fields">
                <label>
                  Category
                  <select name="type">
                    {['Maintenance', 'Tires', 'Recall', 'Bodywork', 'Plan'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Cost ($)
                  <input type="number" name="amount" min="0" step="0.01" inputMode="decimal" />
                </label>
              </div>
              <label>
                Work completed
                <textarea name="notes" rows={3} />
              </label>
              <p className="muted">
                Saved in this browser only. A newer, higher reading updates your odometer. A maintenance
                entry with mileage starts a new service interval.
              </p>
              <button className="primary wide save-record" type="submit">
                Save record
              </button>
            </form>
          )}
          {modal === 'remove' && (
            <>
              <p>
                Remove “{custom.find((x) => x.id === removal)?.title}” from this browser? Your odometer
                will stay the same.
              </p>
              <div className="actions">
                <button className="secondary" onClick={close}>
                  Cancel
                </button>
                <button className="primary remove" onClick={deleteEntry}>
                  Remove entry
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
