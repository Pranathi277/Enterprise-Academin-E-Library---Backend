package com.library.gateway.controller;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import reactor.core.publisher.Mono;

/**
 * Exposes live Eureka service-registration status and configured API Gateway routes
 * for diagnostics, monitoring, and the Admin Service Mesh dashboard.
 */
@RestController
@RequestMapping("/gateway")
public class GatewayRegistryController {

    private final DiscoveryClient discoveryClient;
    private final RouteLocator routeLocator;

    public GatewayRegistryController(DiscoveryClient discoveryClient, RouteLocator routeLocator) {
        this.discoveryClient = discoveryClient;
        this.routeLocator = routeLocator;
    }

    @GetMapping("/services")
    public Mono<Map<String, Object>> getRegisteredServices() {
        List<Map<String, Object>> services = discoveryClient.getServices().stream()
                .sorted()
                .map(serviceId -> {
                    var instances = discoveryClient.getInstances(serviceId).stream()
                            .map(inst -> Map.<String, Object>of(
                                    "instanceId", inst.getInstanceId() != null ? inst.getInstanceId() : inst.getHost() + ":" + inst.getPort(),
                                    "host", inst.getHost(),
                                    "port", inst.getPort(),
                                    "uri", inst.getUri().toString()
                            ))
                            .toList();
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("serviceId", serviceId);
                    entry.put("instanceCount", instances.size());
                    entry.put("instances", instances);
                    return entry;
                })
                .toList();

        return routeLocator.getRoutes()
                .map(route -> Map.<String, Object>of(
                        "routeId", route.getId(),
                        "uri", route.getUri().toString(),
                        "predicate", route.getPredicate().toString()
                ))
                .collectList()
                .map(routes -> {
                    Map<String, Object> payload = new LinkedHashMap<>();
                    payload.put("timestamp", Instant.now().toString());
                    payload.put("gatewayStatus", "UP");
                    payload.put("registeredServicesCount", services.size());
                    payload.put("registeredServices", services);
                    payload.put("routesCount", routes.size());
                    payload.put("routes", routes);
                    return payload;
                });
    }
}
