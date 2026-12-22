import React from 'react'
import { ChevronRight } from 'lucide-react'
import { checks, tires, LAST_SERVICE } from './data'
import { Disclosure, Facts, fmt, date, recall, Photo } from './ui'
import { CAMRY_ODO, camryForecast, camryHistory } from './camry/records.js'

function CamryCategory({ records, type, title, open, openRecord }) {
  const rows = camryHistory(records, type)
  const latest = rows[0]
  return (
    <Disclosure
      title={title}
      subtitle={latest ? date(latest.date) : 'No entries'}
      status={latest ? rows.length + (rows.length === 1 ? ' record' : ' records') : undefined}
    >
      {rows.map((record) => (
        <div key={record.id} style={{ overflowWrap: 'anywhere' }}>
          <button className="text-link" onClick={() => openRecord(record.id)}>
            {record.title} <ChevronRight size={16} />
          </button>
          <p>
            {date(record.date)} · {record.shop}
            {record.odo != null && ' · ' + fmt(record.odo) + ' mi'}
          </p>
        </div>
      ))}
      {!latest && (
        <button className="text-link" onClick={() => open('entry')}>
          Log service <ChevronRight size={16} />
        </button>
      )}
    </Disclosure>
  )
}

function CamryHealth({ odo = CAMRY_ODO, records, open, openRecord }) {
  const plan = camryForecast(odo, records)
  const hasReading = Number.isFinite(odo.miles)
  return (
    <section className="subpage narrow">
      <div className="page-title">
        <div>
          <h1>Vehicle health</h1>
          <p>Camry TRD · Based on your service log</p>
        </div>
      </div>
      <div className="list">
        <Disclosure
          title="Odometer"
          subtitle={hasReading ? date(odo.date) : 'Add your first reading'}
          status={hasReading ? fmt(odo.miles) + ' mi' : undefined}
        >
          {hasReading && (
            <Facts items={[
              ['Annual mileage', odo.annual ? fmt(odo.annual) + ' mi' : 'Unset'],
              ['Next reminder', plan ? fmt(plan.target) + ' mi' : 'Pending maintenance record'],
            ]} />
          )}
          <button className="text-link" onClick={() => open('mileage')}>
            {hasReading ? 'Update mileage' : 'Add mileage'} <ChevronRight size={16} />
          </button>
        </Disclosure>
        <Disclosure title="Service reminder" subtitle={plan ? fmt(plan.target) + ' mi' : 'Set up a reminder'}>
          {plan ? (
            <>
              <Facts items={[
                ['Last maintenance', date(plan.last.date)],
                ['Miles since service', fmt(plan.used)],
                ['Six-month check-in', plan.checkpoint],
                ['Mileage estimate', plan.remaining ? plan.estimated : 'Target reached'],
              ]} />
              <button className="text-link" onClick={() => open('next')}>View reminder <ChevronRight size={16} /></button>
            </>
          ) : (
            <>
              <p>Log maintenance with mileage and keep your current odometer up to date to see the next reminder.</p>
              <button className="text-link" onClick={() => open('entry')}>Log service <ChevronRight size={16} /></button>
            </>
          )}
        </Disclosure>
      </div>
      <h2 className="subheading">Service history</h2>
      <div className="list">
        {['Maintenance', 'Tires', 'Bodywork'].map((type) => (
          <CamryCategory key={type} type={type} title={type} records={records} open={open} openRecord={openRecord} />
        ))}
      </div>
    </section>
  )
}

function CamryCoverage({ records, open, openRecord }) {
  return (
    <section className="subpage narrow">
      <div className="page-title">
        <div>
          <h1>Recall &amp; coverage</h1>
          <p>Camry TRD · Check your VIN with Toyota for open recalls and service campaigns.</p>
        </div>
      </div>
      <div className="list">
        <Disclosure title="Recall lookup" subtitle="Toyota and NHTSA">
          <p>Enter your VIN directly on either official site. This garage does not check recall status.</p>
          <div><a className="text-link" href="https://www.toyota.com/recall/" target="_blank" rel="noreferrer">
            Check with Toyota <ChevronRight size={16} />
          </a></div>
          <div><a className="text-link" href="https://www.nhtsa.gov/recalls" target="_blank" rel="noreferrer">
            Check with NHTSA <ChevronRight size={16} />
          </a></div>
        </Disclosure>
      </div>
      <h2 className="subheading">Your records</h2>
      <div className="list">
        <CamryCategory type="Recall" title="Recall work" records={records} open={open} openRecord={openRecord} />
        <CamryCategory type="Plan" title="Service plans" records={records} open={open} openRecord={openRecord} />
      </div>
    </section>
  )
}

export function Health({ car, odo, openRecord, open, records }) {
  if (car === 'camry') return <CamryHealth {...{ odo, openRecord, open, records }} />
  return (
    <section className="subpage narrow">
      <div className="page-title">
        <div>
          <h1>Vehicle health</h1>
          <p>Based on service records through {date(LAST_SERVICE)}.</p>
        </div>
      </div>
      <div className="list">
        <Disclosure
          image="tire"
          title="Falken Wildpeak A/T Trail"
          subtitle="Tire history"
          status="Estimated"
        >
          <Facts
            items={[
              ['Size', '225/60R18'],
              ['Likely installation', date(tires.date)],
              ['Estimated odometer', '~' + fmt(tires.estimatedOdo) + ' mi'],
              [
                'Estimated use',
                tires.odoBounds
                  .map((m) => fmt(Math.max(0, odo.miles - m)))
                  .reverse()
                  .join('–') + ' mi',
              ],
            ]}
          />
          <p>
            The range uses Toyota’s August and December readings. The estimate assumes a September 19
            installation and steady driving between visits. Tread depth is unknown.
          </p>
          <button className="text-link" onClick={() => openRecord(tires.date)}>
            View tire record <ChevronRight size={16} />
          </button>
        </Disclosure>
        {checks.map((c) => (
          <Disclosure key={c.title} image={c.image} title={c.title} status={c.status}>
            <p>{c.desc}</p>
            <p>
              {c.recordDate ? date(c.recordDate) : 'No replacement record'}
              {c.odo ? ' · ' + fmt(c.odo) + ' mi' : ''}
            </p>
            {c.recordDate && (
              <button className="text-link" onClick={() => openRecord(c.recordDate)}>
                View service record <ChevronRight size={16} />
              </button>
            )}
          </Disclosure>
        ))}
      </div>
    </section>
  )
}
export function Coverage({ car, openRecord, open, records }) {
  if (car === 'camry') return <CamryCoverage {...{ openRecord, open, records }} />
  return (
    <section className="subpage narrow">
      <div className="page-title">
        <h1>Recall &amp; coverage</h1>
      </div>
      <div className="list">
        <Disclosure
          image="hybrid"
          title="Cablegate · 25TD01"
          subtitle={date(recall.date)}
          status="Completed"
        >
          <Photo name="hybrid" alt="Hybrid drivetrain illustration" className="recall-photo" />
          <p>
            Hudson Toyota inspected the rear motor cable and installed a connector seal under operation
            25TD01R2. The invoice does not show a full cable replacement.
          </p>
          <Facts
            items={[
              ['Odometer', fmt(recall.odo) + ' mi'],
              ['Owner cost', '$0.00 · Warranty'],
            ]}
          />
          <button className="text-link" onClick={() => openRecord(recall.date)}>
            View repair record <ChevronRight size={16} />
          </button>
        </Disclosure>
      </div>
      <h2 className="subheading">Prepaid maintenance</h2>
      <div className="list">
        <Disclosure title="Hudson Toyota" subtitle="Oct 14, 2026">
          <Facts
            items={[
              ['Service plan', '$325.00'],
              ['Tax', '$21.54'],
              ['Invoice total', '$346.54'],
            ]}
          />
          <p>
            The invoice confirms a prepaid maintenance purchase. It does not state the number of included
            visits or the coverage end date.
          </p>
          <button className="text-link" onClick={() => openRecord('2026-10-14')}>
            View purchase record <ChevronRight size={16} />
          </button>
        </Disclosure>
        <Disclosure title="Team Toyota of Glen Mills" subtitle="Mar 12, 2024">
          <Facts
            items={[
              ['Toyota Service Care', '$339.20'],
              ['Term', '2 years'],
              ['Last recorded use', 'Nov 24, 2025'],
            ]}
          />
          <button className="text-link" onClick={() => openRecord('2024-03-12')}>
            View purchase record <ChevronRight size={16} />
          </button>
        </Disclosure>
      </div>
    </section>
  )
}
