output "alb_dns_name" {
  description = "Public DNS name of the Application Load Balancer"
  value       = aws_lb.main.dns_name
}

output "frontend_url" {
  description = "Public URL of the React E-Library Frontend"
  value       = "http://${aws_lb.main.dns_name}"
}

output "api_gateway_url" {
  description = "Public URL of the Spring Cloud API Gateway"
  value       = "http://${aws_lb.main.dns_name}:8080"
}

output "rds_endpoint" {
  description = "Managed PostgreSQL endpoint"
  value       = aws_db_instance.postgres.endpoint
}
