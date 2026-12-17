import type { Anixart } from 'anixapi'
import { Channel } from 'anixapi/dist/api/channel/channel'
import { Profile } from 'anixapi/dist/api/profile/profile'
import { ProfileList } from 'anixapi/dist/api/profile/profileList'
import { ProfileReleaseVote } from 'anixapi/dist/api/profile/profileReleaseVote'

// The CommonJS registry instantiates every API module, including unused ones.
export class Endpoints {
  readonly channel
  readonly profile
  readonly profileList
  readonly profileReleaseVote

  constructor(client: Anixart) {
    this.channel = new Channel(client)
    this.profile = new Profile(client)
    this.profileList = new ProfileList(client)
    this.profileReleaseVote = new ProfileReleaseVote(client)
  }
}
