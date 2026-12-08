import Image from 'next/image'

export default function RunnerLoading() {
  return <div className="runner-loading" aria-hidden="true">
    <Image className="runner-body" src="/anatomical-runner.webp" width={720} height={480} alt="" unoptimized/>
  </div>
}

