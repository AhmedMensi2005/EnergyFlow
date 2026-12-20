
import api from "./api";

// SmartThings controller endpoints
export const sendSmartThingsChange = async (deviceId, field, value) => {
    const endpoints = {
        power: {
            url: `/api/smartthings/control/device/${deviceId}/power/`,
            data: { power: value ? "on" : "off" },
        },
        target_temperature: {
            url: `/api/smartthings/control/device/${deviceId}/target-temperature/`,
            data: { target_temperature: value },
        },
        mode: {
            url: `/api/smartthings/control/device/${deviceId}/mode/`,
            data: { mode: value },
        },
        fan_speed: {
            url: `/api/smartthings/control/device/${deviceId}/fan-speed/`,
            data: { fan_speed: value },
        },
        fan_oscillation_mode: {
            url: `/api/smartthings/control/device/${deviceId}/fan-oscillation-mode/`,
            data: { fan_oscillation_mode: value },
        },
    };

    const endpoint = endpoints[field];
    if (!endpoint) {
        throw new Error(`Unsupported device control: ${field}`);
    }

    const response = await api.post(endpoint.url, endpoint.data);
    return response;

};

// Update the Django Device after SmartThings accepts the command
export const updateDeviceInDatabase = async (deviceId, data) =>{
    const response = await api.put(`/api/devices/${deviceId}/`, data);
    return response;
}
    

// Update the latest Measurement after SmartThings accepts the command
export const updateLatestMeasurement = async (deviceId, data) =>{
    const response = await api.put(`/api/devices/${deviceId}/mesurements/latest/`, data);
    return response;
}


export const updateSmartThingsDevice = async (deviceId, name) => {
  return await api.patch(
    `/api/smartthings/control/device/${deviceId}/name/`,
    { name }
  );
};

export const updateSmartThingsDeviceLabel = async (deviceId, label) => {
  return await api.patch(
    `/api/smartthings/control/device/${deviceId}/label/`,
    { label }
  );
};
