import {sources,type SourceKey} from './rules/sources'

export default function SourceBadges({items}:{items:readonly SourceKey[]}) {
  return <span className="form-badges">{items.map(key=><a key={key} href={sources[key].url} title={sources[key].name+' · '+sources[key].title}>{key}</a>)}</span>
}

