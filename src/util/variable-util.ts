/** A reference to a variable field from a block. */
export interface VariableReference {
    referencingField: {id: string; value: unknown};
    [key: string]: unknown;
}

/** A target with blocks. */
interface VariableTarget {
    blocks: {
        getAllVariableAndListReferences (
            optBlocks: unknown,
            shouldIncludeBroadcast: boolean
        ): Record<string, VariableReference[]>;
    };
}

/** A map of variable id to references. */
type VariableReferences = Record<string, VariableReference[]>;

class VariableUtil {
    static _mergeVarRefObjects (accum: VariableReferences, obj2: VariableReferences): VariableReferences {
        for (const id in obj2) {
            const existing = accum[id];
            if (existing) {
                accum[id] = existing.concat(obj2[id] as VariableReference[]);
            } else {
                accum[id] = obj2[id] as VariableReference[];
            }
        }
        return accum;
    }

    /**
     * Get all variable/list references in the given list of targets
     * in the project.
     * @param targets The list of targets to get the variable and list references from.
     * @param shouldIncludeBroadcast Whether to include broadcast message fields.
     * @returns An object with variable ids as the keys and a list of block fields referencing the variable.
     */
    static getAllVarRefsForTargets (targets: VariableTarget[], shouldIncludeBroadcast: boolean): VariableReferences {
        return targets
            .map(t => t.blocks.getAllVariableAndListReferences(null, shouldIncludeBroadcast))
            .reduce(VariableUtil._mergeVarRefObjects, {} as VariableReferences);
    }

    /**
     * Give all variable references provided a new id and possibly new name.
     * @param referencesToUpdate Context of the change, the object containing variable references to update.
     * @param newId ID of the variable that the old references should be replaced with
     * @param optNewName New variable name to merge with. The old variable name in the references being updated
     * should be replaced with this new name. If this parameter is not provided or is '', no name change occurs.
     */
    static updateVariableIdentifiers (
        referencesToUpdate: VariableReference[],
        newId: string,
        optNewName?: string | null
    ): void {
        referencesToUpdate.map(ref => {
            ref.referencingField.id = newId;
            if (optNewName) {
                ref.referencingField.value = optNewName;
            }
            return ref;
        });
    }
}

export default VariableUtil;
