import Variable from '../engine/variable.js';
import log from '../util/log.js';

/** A cloud variable update message. */
export interface VarUpdateData {
    /** The name of the variable to update. */
    name: string;
    /** The scalar value to update the variable with. */
    value: number | string;
}

/** A cloud io data post message. */
export interface CloudIOData {
    varUpdate?: VarUpdateData;
}

/** A cloud data provider responsible for the server connection. */
export interface CloudProvider {
    updateVariable (name: string, value: number | string): void;
    createVariable (name: string, value: unknown): void;
    renameVariable (oldName: string, newName: string): void;
    deleteVariable (name: string): void;
    requestCloseConnection (): void;
}

/** Minimal runtime surface used by the cloud io device. */
interface CloudRuntime {
    canAddCloudVariable (): boolean;
}

/** Minimal stage surface used by the cloud io device. */
interface CloudStage {
    lookupVariableByNameAndType (name: string, type: string): Variable | null | undefined;
}

/**
 * Cloud IO Device responsible for sending and receiving messages from
 * cloud provider (managing the cloud server connection) and interacting
 * with cloud variables in the current project.
 */
class Cloud {
    provider: CloudProvider | null;
    runtime: CloudRuntime;
    stage: CloudStage | null;

    /**
     * @param runtime The runtime context for this cloud io device.
     */
    constructor (runtime: CloudRuntime) {
        /**
         * Reference to the cloud data provider, responsible for managing
         * the web socket connection to the cloud data server.
         */
        this.provider = null;

        /**
         * Reference to the runtime that owns this cloud io device.
         */
        this.runtime = runtime;

        /**
         * Reference to the stage target which owns the cloud variables
         * in the project.
         */
        this.stage = null;
    }

    /**
     * Set a reference to the cloud data provider.
     * @param provider The cloud data provider
     */
    setProvider (provider: CloudProvider): void {
        this.provider = provider;
    }

    /**
     * Set a reference to the stage target which owns the cloud variables in the project.
     * @param stage The stage target
     */
    setStage (stage: CloudStage): void {
        this.stage = stage;
    }

    /**
     * Handle incoming data to this io device.
     * @param data The cloud io data object to process
     */
    postData (data: CloudIOData): void {
        if (data.varUpdate) {
            this.updateCloudVariable(data.varUpdate);
        }
    }

    /**
     * @param variable - variable to create on the cloud provider
     */
    requestCreateVariable (variable: Variable): void {
        if (this.runtime.canAddCloudVariable()) {
            if (this.provider) {
                this.provider.createVariable(variable.name, variable.value);
                // We'll set the cloud flag and update the
                // cloud variable limit when we actually
                // get a confirmation from the cloud data server
            }
        } // TODO else track creation for later
    }

    /**
     * Request the cloud data provider to update the given variable with the given value.
     * Does nothing if this io device does not have a provider set.
     * @param name The name of the variable to update
     * @param value The value to update the variable with
     */
    requestUpdateVariable (name: string, value: string | number): void {
        if (this.provider) {
            this.provider.updateVariable(name, value);
        }
    }

    /**
     * Request the cloud data provider to rename a variable.
     * Does nothing if this io device does not have a provider set.
     * @param oldName The name of the variable to rename
     * @param newName The new name for the variable
     */
    requestRenameVariable (oldName: string, newName: string | number): void {
        if (this.provider) {
            this.provider.renameVariable(oldName, String(newName));
        }
    }

    /**
     * Request the cloud data provider to delete the variable with the given name.
     * Does nothing if this io device does not have a provider set.
     * @param name The name of the variable to delete
     */
    requestDeleteVariable (name: string): void {
        if (this.provider) {
            this.provider.deleteVariable(name);
        }
    }

    /**
     * Update a cloud variable in the runtime based on the message received from the cloud provider.
     * @param varUpdate An object describing a cloud variable update received from the cloud data provider.
     */
    updateCloudVariable (varUpdate: VarUpdateData): void {
        const varName = varUpdate.name;

        const variable = this.stage ? this.stage.lookupVariableByNameAndType(varName, Variable.SCALAR_TYPE) : null;
        if (!variable || !variable.isCloud) {
            log.warn(`Received an update for a cloud variable that does not exist: ${varName}`);
            return;
        }

        variable.value = varUpdate.value;
    }

    /**
     * Request the cloud data provider to close the web socket connection and clear this io device of
     * references to the cloud data provider and the stage.
     */
    clear (): void {
        if (!this.provider) return;

        this.provider.requestCloseConnection();
        this.provider = null;
        this.stage = null;
    }
}

export default Cloud;
