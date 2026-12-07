export default function StorePicker({ stores, onPick }) {
  return (
    <section className="view" id="pick">
      <div className="head">
        <div><h2>Choose a store</h2>
          <span className="muted">Each store has its own stocks. Pick the one you are working on.</span></div>
      </div>
      <div className="roles" id="storeChoices">
        {Object.entries(stores).map(([k, label]) => (
          <button className="card storebtn" key={k} onClick={() => onPick(k)}>
            <h3>{label}</h3>
            <span className="muted">Separate stock and delivery records for {label}.</span>
          </button>
        ))}
      </div>
    </section>
  );
}
