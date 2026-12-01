import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IBlockList } from "../interface/block-list.interface";
import { BlockList } from "../model/block.model";


export class BlockListRepository extends AbstractRepository<IBlockList> {
    constructor(){
        super(BlockList);
    }
}