import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IFreiendList } from "../interface/friend-list.interface";
import { FriendList } from "../model/friend.model";

export class FriendListRepository extends AbstractRepository<IFreiendList> {
    constructor(){
        super(FriendList);
    }
}