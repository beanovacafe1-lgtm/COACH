export default function PushUpAnatomy() {
  return <div className="push-up-anatomy">
    <video controls playsInline loop preload="metadata" aria-label="Annotated push-up demonstration">
      <source src="/push-up-demo.webm" type="video/webm"/>
      <a href="/push-up-demo.webm">Download the push-up demonstration</a>
    </video>
    <p><strong>Elbow angle</strong> · Bend your elbows to lower your chest, then extend them to press back up.</p>
    <small>The arc shows the angle between the upper arm and forearm.</small>
  </div>
}

