type Props = { title: string };

export default function PlaceholderPage({ title }: Props) {
  return (
    <section className="page-section">
      <div className="section-heading">
        <div><span className="eyebrow">WORKSPACE MODULE</span><h2>{title}</h2></div>
      </div>
      <div className="surface empty-state">
        <h3>Migration in progress</h3>
        <p>This module will be connected to the existing BLACKGLASS workflow after its current behaviour and permissions have been verified.</p>
      </div>
    </section>
  );
}
